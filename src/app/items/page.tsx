"use client";

import { useEffect, useState } from "react";
import { Edit2, Plus, Trash2, X, Check } from "lucide-react";
import { MobileNav } from "@/components/MobileNav";
import { TopBar } from "@/components/TopBar";
import { formatInrCompact, paiseToRupees } from "@/lib/money";
import { UnitOptions, type UnitType } from "@/router/intent.schema";

type ItemRow = {
  id: string;
  name: string;
  aliases: string[];
  defaultUnit: string;
  pricePerUnit: number | null;
};

export default function ItemsPage() {
  const [items, setItems] = useState<ItemRow[]>([]);
  const [search, setSearch] = useState("");
  const [editingItem, setEditingItem] = useState<ItemRow | null>(null);
  const [editName, setEditName] = useState("");
  const [editUnit, setEditUnit] = useState<UnitType>("unit");
  const [editRate, setEditRate] = useState("");
  const [editAliases, setEditAliases] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState<UnitType>("unit");
  const [newRate, setNewRate] = useState("");
  const [newAliases, setNewAliases] = useState("");

  const load = () => {
    fetch("/api/items")
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = items.filter(
    (it) =>
      it.name.toLowerCase().includes(search.toLowerCase()) ||
      it.aliases.some((a) => a.toLowerCase().includes(search.toLowerCase()))
  );

  const startEdit = (it: ItemRow) => {
    setEditingItem(it);
    setEditName(it.name);
    setEditUnit((it.defaultUnit as UnitType) || "unit");
    setEditRate(it.pricePerUnit !== null ? String(paiseToRupees(it.pricePerUnit)) : "");
    setEditAliases(it.aliases.join(", "));
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    const val = editRate ? Number(editRate) : null;
    const aliasList = editAliases
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);

    await fetch("/api/items", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingItem.id,
        name: editName.trim(),
        defaultUnit: editUnit,
        priceRupees: val !== null && !isNaN(val) ? val : null,
        aliases: aliasList,
      }),
    });
    setEditingItem(null);
    load();
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}" from inventory?`)) return;
    const res = await fetch("/api/items", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      alert(`Could not delete "${name}". Please try again.`);
      return;
    }
    if (editingItem?.id === id) setEditingItem(null);
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const val = newRate ? Number(newRate) : null;
    const aliasList = newAliases
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);

    await fetch("/api/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName.trim(),
        defaultUnit: newUnit,
        priceRupees: val !== null && !isNaN(val) ? val : null,
        aliases: aliasList,
      }),
    });
    setShowAddModal(false);
    setNewName("");
    setNewRate("");
    setNewAliases("");
    load();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      <TopBar />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-3 p-4 pb-24">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-stone-900">
              Inventory & Items ({items.length})
            </h1>
            <p className="text-xs text-stone-500">
              Manage items, prices, units, and spoken aliases
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" />
            Add Item
          </button>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items, Hindi/Bengali aliases..."
          className="min-h-[46px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm shadow-2xs focus:border-orange-500 focus:outline-none"
        />

        <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white shadow-2xs">
          {filtered.length === 0 ? (
            <li className="p-6 text-center text-sm text-stone-500">
              No matching items found.
            </li>
          ) : (
            filtered.map((it) => (
              <li
                key={it.id}
                className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-stone-50/50"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-stone-900">{it.name}</span>
                    <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                      /{it.defaultUnit}
                    </span>
                  </div>
                  <div className="truncate text-xs text-stone-500">
                    {it.aliases.length > 0
                      ? it.aliases.join(", ")
                      : "No spoken aliases"}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-bold tabular-nums text-stone-900 text-sm">
                    {it.pricePerUnit !== null
                      ? `₹${paiseToRupees(it.pricePerUnit)}`
                      : "No price"}
                  </span>
                  <button
                    type="button"
                    onClick={() => startEdit(it)}
                    title="Edit item name, price, aliases"
                    className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(it.id, it.name)}
                    title="Delete item"
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>

        {/* Edit Item Modal */}
        {editingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h3 className="text-base font-bold text-stone-900">
                  Edit Item
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleUpdate} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700">
                      Default Unit
                    </label>
                    <select
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value as UnitType)}
                      className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                    >
                      {UnitOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700">
                      Price (₹ per unit)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 52"
                      value={editRate}
                      onChange={(e) => setEditRate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Spoken Aliases (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. atta, aashirvaad, pishai"
                    value={editAliases}
                    onChange={(e) => setEditAliases(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-medium focus:border-orange-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-stone-500">
                    Alternative spoken names in Hindi, Bengali, or English.
                  </p>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="flex-1 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-orange-600 py-2.5 text-xs font-bold text-white hover:bg-orange-700 shadow-xs"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Item Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <h3 className="text-base font-bold text-stone-900">
                  Add New Item
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="e.g. Fortune Sunflower Oil 1L"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700">
                      Default Unit
                    </label>
                    <select
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value as UnitType)}
                      className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                    >
                      {UnitOptions.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-700">
                      Price (₹ per unit)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g. 140"
                      value={newRate}
                      onChange={(e) => setNewRate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Spoken Aliases (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. tel, fortune tel, refined oil"
                    value={newAliases}
                    onChange={(e) => setNewAliases(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-xs font-medium focus:border-orange-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-stone-500">
                    Spoken keywords customers or the shopkeeper might say.
                  </p>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 rounded-xl border border-stone-200 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-orange-600 py-2.5 text-xs font-bold text-white hover:bg-orange-700 shadow-xs"
                  >
                    Add to Inventory
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
      <MobileNav />
    </div>
  );
}
