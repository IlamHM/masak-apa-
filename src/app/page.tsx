"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Info,
  Pencil,
  PlusCircle,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

type PantryItem = {
  id: string;
  name: string;
  category: string;
};

type RecipeResult = {
  title: string;
  summary: string;
  steps: string[];
  tags: string[];
  estimated_time: string;
  ingredients: string[];
};

type FirestoreCollectionItem = {
  title?: string;
  status?: string;
  ingredients?: unknown;
  recipes?: unknown;
  id: string;
  firestoreId?: string;
};

type SavedCollection = {
  id: number;
  title: string;
  status: string;
  ingredients: string[];
  recipes: RecipeResult[];
  firestoreId?: string;
};

const initialPantryItems: PantryItem[] = [];
const PANTRY_STORAGE_KEY = "masak-apa-pantry";

export default function Home() {
  const { user } = useAuth();
  const [pantryItems, setPantryItems] = useState<PantryItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(PANTRY_STORAGE_KEY);
      if (!saved) return initialPantryItems;
      const parsed = JSON.parse(saved) as PantryItem[];
      return Array.isArray(parsed) ? parsed : initialPantryItems;
    } catch {
      return initialPantryItems;
    }
  });
  const [sheetSelection, setSheetSelection] = useState<string[]>([]);
  const [results, setResults] = useState<RecipeResult[]>([]);
  const [collection, setCollection] = useState<SavedCollection[]>([]);
  const [selectedCollectionId, setSelectedCollectionId] = useState<number | null>(null);
  const [selectedResultIndexes, setSelectedResultIndexes] = useState<number[]>([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [savingCollection, setSavingCollection] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [newIngredientName, setNewIngredientName] = useState("");
  const [newIngredientCategory, setNewIngredientCategory] = useState("Produce");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftCategory, setDraftCategory] = useState("Produce");
  const [showControls, setShowControls] = useState(false);
  const [dietType, setDietType] = useState("Any");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [collectionsLoading, setCollectionsLoading] = useState(false);

  const gridColsMap = {
    1: "md:grid-cols-1",
    2: "md:grid-cols-2",
    3: "md:grid-cols-3"
  };

  const syncCollectionIds = (items: SavedCollection[]) =>
    items.map((item, index) => ({ ...item, id: index + 1 }));

  const loadFirestoreCollections = useCallback(async (uid: string) => {
    setCollectionsLoading(true);

    try {
      const res = await fetch(`/api/collection?userId=${encodeURIComponent(uid)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to load collections");
      }

      const savedCollections = Array.isArray(data.collections) ? data.collections : [];
      setCollection(
        syncCollectionIds(
          savedCollections.map((item: FirestoreCollectionItem) => ({
            title: item.title || "Untitled",
            status: item.status || "Saved",
            ingredients: Array.isArray(item.ingredients) ? item.ingredients : [],
            recipes: Array.isArray(item.recipes) ? item.recipes : [],
            firestoreId: item.firestoreId || item.id,
          }))
        )
      );
    } catch (error) {
      console.error("Load collections failed", error);
    } finally {
      setCollectionsLoading(false);
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(PANTRY_STORAGE_KEY, JSON.stringify(pantryItems));
  }, [pantryItems]);

  useEffect(() => {
    if (!user) {
      queueMicrotask(() => {
        setCollection([]);
        setSelectedCollectionId(null);
      });
      return;
    }

    queueMicrotask(() => {
      loadFirestoreCollections(user.uid);
    });
  }, [user, loadFirestoreCollections]);

  const selectedIngredients = useMemo(
    () => pantryItems.filter((item) => sheetSelection.includes(item.id)),
    [pantryItems, sheetSelection]
  );

  const selectedCollection = selectedCollectionId
    ? collection.find((item) => item.id === selectedCollectionId) || null
    : null;

  const activeResults = selectedCollection
    ? selectedCollection.recipes
    : results;

  const selectedResults = selectedResultIndexes
    .map((index) => activeResults[index])
    .filter(Boolean) as RecipeResult[];

  const isSavedCollectionView = Boolean(selectedCollection?.firestoreId);

  const handleToggleIngredient = (id: string) => {
    setSheetSelection((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const handleStartEdit = (item: PantryItem) => {
    setEditingId(item.id);
    setDraftName(item.name);
    setDraftCategory(item.category);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setDraftName("");
    setDraftCategory("Produce");
  };

  const handleSaveEdit = () => {
    if (!editingId || !draftName.trim()) return;
    setPantryItems((current) =>
      current.map((item) =>
        item.id === editingId
          ? { ...item, name: draftName.trim(), category: draftCategory.trim() || "Produce" }
          : item
      )
    );
    setEditingId(null);
    setDraftName("");
    setDraftCategory("Produce");
  };

  const handleAddIngredient = () => {
    const cleanedName = newIngredientName.trim();
    if (!cleanedName) return;
    const id = cleanedName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + `-${Date.now()}`;
    setPantryItems((current) => [
      ...current,
      { id, name: cleanedName, category: newIngredientCategory || "Produce" },
    ]);
    setNewIngredientName("");
    setNewIngredientCategory("Produce");
  };

  const handleDeleteIngredient = (id: string) => {
    setPantryItems((current) => current.filter((item) => item.id !== id));
    setSheetSelection((current) => current.filter((selectedId) => selectedId !== id));
    if (editingId === id) {
      handleCancelEdit();
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const ingredientNames = selectedIngredients.map((item) => item.name);
      if (ingredientNames.length === 0) {
        setResults([]);
        setIsGenerating(false);
        return;
      }

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredients: ingredientNames,
          userId: user?.uid ?? null,
          dietType,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error("Generate failed", data);
        const message = typeof data.error === "string" ? data.error : "Terjadi kesalahan saat memuat resep.";
        setResults([
          {
            title: "Gagal menghasilkan resep",
            summary: message,
            steps: [],
            tags: [],
            estimated_time: "",
            ingredients: [],
          },
        ]);
        setErrorMessage(message);
        setIsGenerating(false);
        return;
      }

      const recipes = (data.recipes || []).slice(0, 3);
      const mapped = recipes.map((r: { [key: string]: unknown }) => ({
        title: r.name || r.title || "Resep",
        // keep a summary for legacy display, but also capture steps as an array
        summary: r.summary || (Array.isArray(r.steps) ? r.steps.join(" ") : ""),
        steps: Array.isArray(r.steps)
          ? r.steps
          : typeof r.steps === "string"
          ? [r.steps]
          : r.summary
          ? [r.summary]
          : [],
        tags: Array.isArray(r.ingredients) ? r.ingredients.slice(0, 3) : [],
        estimated_time: r.estimated_time || r.time || "",
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
      }));

      setResults(mapped);
      setSelectedResultIndexes([]);
      setSelectedCollectionId(null);
    } catch (e) {
      const message = String(e);
      console.error(message);
      setErrorMessage(message);
      setResults([
        {
          title: "Gagal menghasilkan resep",
          summary: message,
          steps: [],
          tags: [],
          estimated_time: "",
          ingredients: [],
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleResultSelect = (index: number) => {
    setSelectedResultIndexes((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index]
    );
  };

  const openSaveCollectionModal = () => {
    const recipesToSave = selectedResultIndexes.length > 0 ? selectedResults : results;
    if (recipesToSave.length === 0) return;

    const defaultLabel = selectedResultIndexes.length > 0
      ? `Selected ${selectedResultIndexes.length} recipes`
      : `Saved ${recipesToSave.length} recipes`;

    setCollectionName(defaultLabel);
    setShowSaveModal(true);
  };

  const handleCloseSaveModal = () => {
    setShowSaveModal(false);
  };

  const handleSaveCollection = async () => {
    const recipesToSave = selectedResultIndexes.length > 0 ? selectedResults : results;
    if (recipesToSave.length === 0) return;
    if (!collectionName.trim()) return;

    setSavingCollection(true);

    const nextId = collection.length + 1;
    const title = collectionName.trim();

    const payload = {
      userId: user?.uid ?? null,
      title,
      status: "Saved",
      ingredients: selectedIngredients.map((item) => item.name),
      recipes: recipesToSave,
    };

    try {
      // Send to your backend endpoint instead of writing from the client
      const res = await fetch("/api/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");

      setCollection((current) =>
        syncCollectionIds([
          {
            id: nextId,
            title,
            status: "Saved",
            ingredients: payload.ingredients,
            recipes: recipesToSave,
            firestoreId: data.id,
          },
          ...current,
        ])
      );
      setSelectedResultIndexes([]);
      setShowSaveModal(false);
      setCollectionName("");
    } catch (error) {
      console.error("Save collection failed", error);
    } finally {
      setSavingCollection(false);
    }
  };

  const handleDeleteCollection = async (firestoreId?: string, id?: number) => {
    if (!window.confirm("Delete this collection?")) {
      return;
    }

    if (!firestoreId) {
      setCollection((current) => syncCollectionIds(current.filter((item) => item.id !== id)));
      if (selectedCollectionId === id) {
        setSelectedCollectionId(null);
      }
      return;
    }

    try {
      const response = await fetch(`/api/collection?id=${encodeURIComponent(firestoreId)}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete collection");
      }

      setCollection((current) =>
        syncCollectionIds(current.filter((item) => item.firestoreId !== firestoreId))
      );

      if (selectedCollection?.firestoreId === firestoreId) {
        setSelectedCollectionId(null);
      }
    } catch (error) {
      console.error("Failed to delete collection", error);
    }
  };

  const handleRemoveRecipeFromCollection = async (indexToRemove: number) => {
    if (!selectedCollection?.firestoreId) return;

    const updatedRecipes = selectedCollection.recipes.filter((_, index) => index !== indexToRemove);

    try {
      const res = await fetch("/api/collection", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedCollection.firestoreId, recipes: updatedRecipes }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to update collection");

      setCollection((current) =>
        syncCollectionIds(
          current.map((item) =>
            item.firestoreId === selectedCollection.firestoreId
              ? { ...item, recipes: updatedRecipes }
              : item
          )
        )
      );
    } catch (error) {
      console.error("Failed to update collection", error);
    }
  };

  const handleSelectCollection = (id: number) => {
    setSelectedCollectionId((current) => (current === id ? null : id));
    setSelectedResultIndexes([]);
  };

  const totalItems = activeResults.length as 1 | 2 | 3;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-8 px-6 py-8">
      <section className="rounded-[2rem] border border-border/70 bg-background/80 p-6 shadow-sm shadow-slate-900/5 backdrop-blur-xl">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground">
              Dashboard
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
              Build a meal from what you have.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Select ingredients, generate a recipe concept, and preview result cards without leaving the dashboard.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="flex min-w-[12rem] flex-col gap-2 rounded-3xl border border-border/70 bg-muted/80 px-4 py-3 text-sm text-muted-foreground">
              <label htmlFor="dietType" className="font-medium text-foreground">
                Diet type
              </label>
              <select
                id="dietType"
                value={dietType}
                onChange={(e) => setDietType(e.target.value)}
                className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                <option>Any</option>
                <option>Vegetarian</option>
                <option>Vegan</option>
                <option>Low-carb</option>
                <option>High-protein</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="secondary" onClick={handleGenerate} disabled={isGenerating}>
                <Sparkles className="size-4" />
                Cari Ide
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={openSaveCollectionModal}
                disabled={results.length === 0}
              >
                <ClipboardList className="size-4" />
                Simpan
              </Button>
            </div>
          </div>
        </div>
      </section>

      {errorMessage ? (
        <div className="rounded-[2rem] border border-destructive/60 bg-destructive/10 p-6 text-sm text-destructive shadow-sm shadow-slate-900/5">
          <p className="font-semibold">Error</p>
          <p>{errorMessage}</p>
        </div>
      ) : null}

      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.95fr]">
        <div className="space-y-6 rounded-[2rem] border border-border/70 bg-background/80 p-6 shadow-sm shadow-slate-900/5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Ingredients sheet</h2>
              <p className="text-sm text-muted-foreground">
                Pick the items available on your table right now.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-foreground">
                {selectedIngredients.length} selected
              </p>
              <div className="relative group">
                <button
                  type="button"
                  onClick={() => setShowControls((s) => !s)}
                  aria-pressed={showControls}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-muted text-muted-foreground transition hover:border-foreground hover:text-foreground"
                >
                  <Info className="size-4" />
                </button>
                <div className="pointer-events-none absolute right-0 top-full z-10 mt-2 hidden w-max rounded-2xl border border-border/70 bg-background/95 px-3 py-2 text-xs text-muted-foreground shadow-lg shadow-slate-900/5 backdrop-blur-xl group-hover:block">
                  {showControls ? "Hide edit/delete controls" : "Show edit/delete controls"}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {pantryItems.map((item) => {
              const selected = sheetSelection.includes(item.id);
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className={`group relative overflow-hidden rounded-3xl border px-4 py-4 transition-all ${
                    selected
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-muted/80 text-muted-foreground hover:border-foreground/50 hover:bg-background"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleIngredient(item.id)}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div>
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.category}</p>
                    </div>
                    {selected ? <CheckCircle2 className="size-5 text-primary" /> : null}
                  </button>
                    <div className="mt-4 flex items-center justify-end gap-2">
                      {showControls ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            className="inline-flex h-9 items-center rounded-full border border-border/70 bg-background px-3 text-xs font-medium text-foreground transition hover:border-foreground/70"
                          >
                            <Pencil className="mr-2 size-4" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteIngredient(item.id)}
                            className="inline-flex h-9 items-center rounded-full border border-destructive/40 bg-destructive/10 px-3 text-xs font-medium text-destructive transition hover:bg-destructive/20"
                          >
                            <Trash2 className="mr-2 size-4" />
                            Delete
                          </button>
                        </>
                      ) : null}
                    </div>
                    {isEditing ? (
                    <div className="mt-4 rounded-3xl border border-border/70 bg-background p-3">
                      <div className="grid gap-3">
                        <input
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          className="w-full rounded-2xl border border-border bg-muted px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          placeholder="Ingredient name"/>
                        <input
                          value={draftCategory}
                          onChange={(e) => setDraftCategory(e.target.value)}
                          className="w-full rounded-2xl border border-border bg-muted px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                          placeholder="Category"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <Button size="sm" variant="secondary" onClick={handleSaveEdit}>
                            <Save className="mr-2 size-4" />
                            Save
                          </Button>
                          <Button size="sm" variant="outline" onClick={handleCancelEdit}>
                            <X className="mr-2 size-4" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="rounded-3xl border border-border/70 bg-muted p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Selected ingredients</h3>
                <p className="text-xs text-muted-foreground">Tap an item to toggle its selection and use the form to add new pantry entries.</p>
              </div>
              <div className="flex gap-2">
                <input
                  value={newIngredientName}
                  onChange={(e) => setNewIngredientName(e.target.value)}
                  className="w-full min-w-[10rem] rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  placeholder="Add new ingredient"
                />
                <input
                  value={newIngredientCategory}
                  onChange={(e) => setNewIngredientCategory(e.target.value)}
                  className="w-full min-w-[8rem] rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
                  placeholder="Category"
                />
                <Button size="sm" variant="secondary" onClick={handleAddIngredient}>
                  <PlusCircle className="mr-2 size-4" />
                  Add
                </Button>
              </div>
            </div>
            <div className="mt-3 grid gap-2 text-sm text-foreground">
              {selectedIngredients.length > 0 ? (
                selectedIngredients.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl bg-background/90 px-3 py-2"
                  >
                    <span>{item.name}</span>
                    <span className="text-xs text-muted-foreground">{item.category}</span>
                  </div>
                ))
              ) : (
                <p className="rounded-2xl bg-background/90 px-3 py-3 text-sm text-muted-foreground">
                  Select at least one ingredient to generate result cards.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-[2rem] border border-border/70 bg-background/80 p-6 shadow-sm shadow-slate-900/5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Collection preview</h2>
              <p className="text-sm text-muted-foreground">
                {collectionsLoading ? "Loading collections..." : "Recent saved result sets and dashboard snippets."}
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-primary">
              Live
            </span>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm text-muted-foreground">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">Name</th>
                  <th className="px-4 py-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-xs uppercase tracking-[0.2em] text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {collection.map((item) => {
                  const isSelected = selectedCollectionId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={`cursor-pointer transition-colors hover:bg-background/70 ${
                        isSelected ? "bg-primary/10" : ""
                      }`}
                      onClick={() => handleSelectCollection(item.id)}
                    >
                      <td className="px-4 py-4 text-sm text-foreground">{item.title}</td>
                      <td className="px-4 py-4 text-sm font-medium text-foreground">{item.status}</td>
                      <td className="px-4 py-4 text-sm text-foreground">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleDeleteCollection(item.firestoreId, item.id);
                          }}
                          className="rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive transition hover:bg-destructive/20"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="mb-4 flex items-center justify-between gap-4 rounded-3xl border border-border/70 bg-muted/80 px-4 py-3 text-sm text-muted-foreground">
          <span>{selectedResultIndexes.length > 0 ? `${selectedResultIndexes.length} recipe(s) selected` : "Select recipe cards to save a collection."}</span>
          <span>{results.length > 0 ? `${results.length} total generated recipe(s)` : "No generated recipes yet."}</span>
        </div>

        <div className={`grid gap-4 ${gridColsMap[totalItems] || "md:grid-cols-1"}`}>
          {activeResults.length > 0 ? (
            activeResults.map((result, index) => {
              const isSelected = selectedResultIndexes.includes(index);
              return (
                <article
                  key={`${result.title}-${index}`}
                  onClick={() => handleToggleResultSelect(index)}
                  className={`group cursor-pointer rounded-[1.75rem] border p-6 shadow-sm transition-shadow hover:shadow-md ${
                    isSelected
                      ? "border-primary bg-primary/10"
                      : "border-border/70 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Recipe idea</p>
                      <h3 className="mt-3 text-xl font-semibold text-foreground">{result.title}</h3>
                    </div>
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                      <CheckCircle2 className="size-5" />
                    </span>
                  </div>
                  {isSelected ? (
                    <div className="mt-4 rounded-2xl bg-primary/20 px-3 py-2 text-xs font-semibold text-primary">
                      Selected
                    </div>
                  ) : null}
                  {result.steps && result.steps.length > 0 ? (
                    <ol className="mt-4 list-decimal list-inside text-sm leading-6 text-muted-foreground space-y-2">
                      {result.steps.map((step: string, i: number) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">{result.summary}</p>
                  )}

                  {result.ingredients && result.ingredients.length > 0 ? (
                    <div className="mt-4">
                      <p className="text-sm font-semibold text-foreground">Bahan</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {result.ingredients.map((ing: string) => (
                          <span key={ing} className="rounded-full border border-border/60 bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                            {ing}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-wrap gap-2 items-center">
                    {result.estimated_time ? (
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        Estimated time: {result.estimated_time}
                      </span>
                    ) : null}
                    {isSavedCollectionView ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleRemoveRecipeFromCollection(index);
                        }}
                        className="rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive transition hover:bg-destructive/20"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })
          ) : (
            <div className="rounded-[1.75rem] border border-dashed border-border/70 bg-muted p-8 text-center text-sm text-muted-foreground">
              No results yet. Select your ingredients and tap generate.
            </div>
          )}
        </div>
      </section>

      {showSaveModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[2rem] border border-border/70 bg-background p-8 shadow-2xl shadow-slate-900/25">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">
                  Save collection
                </p>
                <h2 className="mt-3 text-2xl font-semibold text-foreground">Name your recipe collection</h2>
              </div>
              <button
                type="button"
                onClick={handleCloseSaveModal}
                className="rounded-full border border-border/70 bg-muted/80 p-2 text-muted-foreground transition hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-foreground">Collection name</label>
              <input
                value={collectionName}
                onChange={(e) => setCollectionName(e.target.value)}
                className="w-full rounded-3xl border border-border bg-muted px-4 py-3 text-sm text-foreground outline-none focus:border-primary"
                placeholder="My dinner ideas"
              />
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={handleCloseSaveModal}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveCollection}
                disabled={!collectionName.trim() || savingCollection}
              >
                {savingCollection ? "Saving..." : "Save collection"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
