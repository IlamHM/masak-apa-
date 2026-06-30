import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import admin from "firebase-admin";

// Initialize Firebase Admin with service account JSON from env
if (!admin.apps.length) {
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (serviceAccount) {
    try {
      admin.initializeApp({
        credential: admin.credential.cert(JSON.parse(serviceAccount)),
      });
    } catch (e) {
      // Caught the error object properly to avoid implicit 'any' bugs
      console.error("Failed to initialize firebase admin", e);
    }
  }
}

const db = admin.apps.length ? admin.firestore() : null;

// Support both legacy ANTHROPIC_* env names and the `.env.local` `CLAUDE_*` names
const API_KEY = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY;

const anthropic = new Anthropic({ apiKey: API_KEY });

// FIX: 'claude-haiku' is an invalid model ID. Updated to a valid identifier.
const MODEL = process.env.ANTHROPIC_MODEL || process.env.CLAUDE_MODEL || "claude-haiku-4-5";

export async function POST(req: Request) {
  try {
    if (!API_KEY) {
      return NextResponse.json({ error: "Missing Anthropic API Key Configuration" }, { status: 500 });
    }

    const { ingredients = [], userId = null, dietType = "Any" } = await req.json();

    if (!Array.isArray(ingredients)) {
      return NextResponse.json({ error: "ingredients must be an array" }, { status: 400 });
    }

    const dietInstruction =
      typeof dietType === "string" && dietType && dietType !== "Any"
        ? ` Sertakan preferensi diet: ${dietType}.`
        : "";

    const prompt = `Buatkan 3 resep masakan singkat dalam format JSON. Masukkan masakan yang dihasilkan berdasarkan bahan-bahan berikut: ${JSON.stringify(
      ingredients
    )}.${dietInstruction} Untuk setiap resep, sertakan field: \"name\" (nama resep), \"ingredients\" (array nama bahan yang dibutuhkan), \"steps\" (array langkah singkat dalam 3-6 poin), dan \"estimated_time\" (perkiraan waktu masak, misal \"30 menit\"). Gunakan bahasa Indonesia sepenuhnya. Keluaran harus berupa JSON murni - sebuah array yang berisi tepat 3 objek resep.`;

    const resp = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1200, // Boosted slightly to ensure the full 3-recipe JSON doesn't get cut off
      messages: [{ role: "user", content: prompt }],
    });

    // Cleaned up text extraction from Anthropic's Message blocks
    let text = "";
    if (resp.content && resp.content[0] && resp.content[0].type === "text") {
      text = resp.content[0].text;
    } else {
      throw new Error("Model returned a non-text block response.");
    }

    // Try to extract JSON from model output
    let recipes: Array<unknown> = [];
    try {
      // Model may reply with markdown or conversational text; look for the boundaries of the JSON array
      const start = text.indexOf("[");
      const end = text.lastIndexOf("]");
      if (start !== -1 && end !== -1) {
        const jsonStr = text.slice(start, end + 1);
        recipes = JSON.parse(jsonStr);
      } else {
        recipes = JSON.parse(text);
      }
    } catch {
      return NextResponse.json({ error: "Failed to parse model output into JSON", raw: text }, { status: 502 });
    }

    // Persist to Firestore if available
    let docId: string | null = null;
    if (db) {
      const docRef = await db.collection("generated_recipes").add({
        ingredients,
        recipes,
        userId,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      docId = docRef.id;
    }

    return NextResponse.json({ recipes, id: docId });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}