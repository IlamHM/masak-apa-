import { NextResponse } from "next/server";
import admin from "firebase-admin";

if (!admin.apps.length) {
  const base64ServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;

  if (base64ServiceAccount) {
    try {
      // Decode the Base64 string back into a raw UTF-8 string, then parse it
      const decryptedJson = Buffer.from(base64ServiceAccount, "base64").toString("utf-8");
      
      admin.initializeApp({
        credential: admin.credential.cert(JSON.parse(decryptedJson)),
      });
    } catch (e) {
      console.error("Failed to parse and initialize firebase admin from Base64", e);
    }
  } else {
    console.warn("FIREBASE_SERVICE_ACCOUNT_BASE64 variable is missing.");
  }
}

const db = admin.apps.length ? admin.firestore() : null;

export async function POST(req: Request) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: "Database initialization failed. Admin SDK is null." },
        { status: 500 }
      );
    }

    const body = await req.json();

    const docRef = await db.collection("collections").add({
      ...body,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return NextResponse.json({ id: docRef.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function serializeDoc(doc: any) {
  const data = doc.data();
  return {
    ...data,
    firestoreId: doc.id,
    createdAt:
      data.createdAt && typeof data.createdAt.toDate === "function"
        ? data.createdAt.toDate().toISOString()
        : data.createdAt ?? null,
  };
}

export async function GET(req: Request) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: "Database initialization failed. Admin SDK is null." },
        { status: 500 }
      );
    }

    const url = new URL(req.url);
    const userId = url.searchParams.get("userId");
    let query: any = db.collection("collections").orderBy("createdAt", "desc");

    if (userId) {
      query = query.where("userId", "==", userId);
    }

    const snapshot = await query.get();
    const collections = snapshot.docs.map(serializeDoc);

    return NextResponse.json({ collections });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: "Database initialization failed. Admin SDK is null." },
        { status: 500 }
      );
    }

    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing collection id." }, { status: 400 });
    }

    await db.collection("collections").doc(id).delete();
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    if (!db) {
      return NextResponse.json(
        { error: "Database initialization failed. Admin SDK is null." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { id, recipes } = body;

    if (!id || !Array.isArray(recipes)) {
      return NextResponse.json(
        { error: "Invalid request. 'id' and 'recipes' are required." },
        { status: 400 }
      );
    }

    await db.collection("collections").doc(id).update({ recipes });
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
