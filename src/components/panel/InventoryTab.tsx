import React, { useState } from 'react';
import { AlertTriangle, Plus, ArrowDownToLine, Trash2, History } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Ingredient } from '../../store/types';
import { formatDateShort, formatINR, formatTimeShort } from '../../utils/format';
import { PortalModal } from '../shared/PortalModal';

export const InventoryTab: React.FC = () => {
  const { state, adjustIngredientStock, saveIngredient } = useAppStore();

  const [view, setView] = useState<'stock' | 'history'>('stock');
  const [adjustModal, setAdjustModal] = useState<{
    ingredient: Ingredient;
    type: 'stock_in' | 'wastage';
  } | null>(null);
  const [adjQty, setAdjQty] = useState('');
  const [adjNote, setAdjNote] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState<Ingredient['unit']>('kg');
  const [newStock, setNewStock] = useState('10');
  const [newThreshold, setNewThreshold] = useState('2');
  const [newCost, setNewCost] = useState('120');

  const lowItems = state.ingredients.filter((i) => i.stock <= i.lowStockThreshold);
  const totalValue = state.ingredients.reduce((sum, i) => sum + i.stock * i.costPerUnit, 0);

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal) return;
    const qty = Number(adjQty);
    if (!qty || qty <= 0) return;
    adjustIngredientStock({
      ingredientId: adjustModal.ingredient.id,
      type: adjustModal.type,
      qty,
      note: adjNote.trim(),
    });
    setAdjustModal(null);
    setAdjQty('');
    setAdjNote('');
  };

  const handleAddIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    saveIngredient({
      name: newName.trim(),
      unit: newUnit,
      stock: Number(newStock) || 0,
      lowStockThreshold: Number(newThreshold) || 1,
      costPerUnit: Number(newCost) || 0,
    });
    setAddModalOpen(false);
    setNewName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Inventory &amp; Recipes</h1>
          <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
            Total stock value <span className="font-mono font-bold text-zinc-800">{formatINR(totalValue)}</span> · Auto-deducted on orders
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-zinc-200/70 p-1">
            <button
              type="button"
              onClick={() => setView('stock')}
              className={`h-9 rounded-lg px-3 text-xs font-bold ${
                view === 'stock' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              Raw Materials
            </button>
            <button
              type="button"
              onClick={() => setView('history')}
              className={`inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-bold ${
                view === 'history' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Stock History
            </button>
          </div>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F]"
          >
            <Plus className="h-4 w-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* Low Stock Alert Banner */}
      {lowItems.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <span className="font-bold">Low Stock Alert ({lowItems.length}): </span>
            {lowItems.map((i) => `${i.name} (${i.stock} ${i.unit})`).join(' · ')}
          </div>
        </div>
      )}

      {view === 'stock' ? (
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Ingredient</th>
                <th className="px-4 py-3 text-right">Current Stock</th>
                <th className="px-4 py-3 text-right">Low Threshold</th>
                <th className="px-4 py-3 text-right">Cost / Unit</th>
                <th className="px-4 py-3 text-right">Stock Value</th>
                <th className="px-4 py-3">Linked Dishes</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {state.ingredients.map((ing) => {
                const isLow = ing.stock <= ing.lowStockThreshold;
                const linkedCount = state.dishes.filter((d) =>
                  d.recipe.some((r) => r.ingredientId === ing.id)
                ).length;
                return (
                  <tr key={ing.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3 font-semibold text-zinc-900">
                      {ing.name}
                      {ing.stock === 0 && (
                        <span className="ml-2 text-[11px] font-bold text-red-700">Out of stock</span>
                      )}
                      {ing.stock > 0 && isLow && (
                        <span className="ml-2 text-[11px] font-bold text-amber-700">Low stock</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-zinc-900">
                      {ing.stock} {ing.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-500">
                      {ing.lowStockThreshold} {ing.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-zinc-600">
                      {formatINR(ing.costPerUnit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F3D2E]">
                      {formatINR(ing.stock * ing.costPerUnit)}
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{linkedCount} dish(es)</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAdjustModal({ ingredient: ing, type: 'stock_in' })}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-[#0F3D2E] hover:bg-emerald-100"
                        >
                          <ArrowDownToLine className="h-3 w-3" />
                          Stock In
                        </button>
                        <button
                          type="button"
                          onClick={() => setAdjustModal({ ingredient: ing, type: 'wastage' })}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          Wastage
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Ingredient</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Change</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Note / Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {state.stockLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-zinc-500">
                    {formatDateShort(log.createdAt)} · {formatTimeShort(log.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-zinc-900">{log.ingredientName}</td>
                  <td className="px-4 py-2.5 capitalize text-zinc-700">
                    {log.type.replace('_', ' ')}
                  </td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono font-bold ${
                      log.qtyDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {log.qtyDelta >= 0 ? `+${log.qtyDelta}` : log.qtyDelta}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-zinc-700">{log.balanceAfter}</td>
                  <td className="px-4 py-2.5 text-zinc-600">
                    {log.note} · <span className="text-zinc-400">{log.staffName}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Stock In / Wastage Modal */}
      <PortalModal
        open={Boolean(adjustModal)}
        onClose={() => setAdjustModal(null)}
        title={
          adjustModal
            ? `${adjustModal.type === 'stock_in' ? 'Stock In' : 'Log Wastage'} — ${adjustModal.ingredient.name}`
            : ''
        }
        subtitle={
          adjustModal
            ? `Current stock: ${adjustModal.ingredient.stock} ${adjustModal.ingredient.unit}`
            : ''
        }
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Quantity ({adjustModal?.ingredient.unit})
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={adjQty}
              onChange={(e) => setAdjQty(e.target.value)}
              className="h-11 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Note / Reason</label>
            <input
              type="text"
              value={adjNote}
              onChange={(e) => setAdjNote(e.target.value)}
              placeholder={
                adjustModal?.type === 'stock_in' ? 'Vendor bill # or delivery note' : 'Spoilage / kitchen prep loss'
              }
              className="h-11 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className={`h-11 w-full rounded-xl text-sm font-bold text-white ${
              adjustModal?.type === 'stock_in'
                ? 'bg-[#0F3D2E] hover:bg-[#14533F]'
                : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            Confirm {adjustModal?.type === 'stock_in' ? 'Stock In' : 'Wastage Log'}
          </button>
        </form>
      </PortalModal>

      {/* Add Ingredient Modal */}
      <PortalModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Raw Ingredient"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAddIngredient} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Item Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Unit</label>
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as Ingredient['unit'])}
                className="h-10 w-full rounded-xl border border-zinc-200 px-2.5 text-sm"
              >
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="L">L</option>
                <option value="ml">ml</option>
                <option value="pcs">pcs</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Cost / Unit (₹)</label>
              <input
                type="number"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Opening Stock</label>
              <input
                type="number"
                step="0.01"
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Low Threshold</label>
              <input
                type="number"
                step="0.01"
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#0F3D2E] text-sm font-bold text-white hover:bg-[#14533F]"
          >
            Save Ingredient
          </button>
        </form>
      </PortalModal>
    </div>
  );
};
