import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Category, Dish, DishAddon, KitchenStation, RecipeItem } from '../../store/types';
import { formatINR, uid } from '../../utils/format';
import { FssaiMark, SafeDishImage } from '../shared/Badges';
import { PortalModal } from '../shared/PortalModal';
import { IMG_BIRYANI } from '../../store/seedData';

const STATIONS: KitchenStation[] = ['Kitchen', 'Tandoor', 'Drinks', 'Desserts'];

export const MenuEditorTab: React.FC = () => {
  const { state, toggleDishStock, saveDish, deleteDish, saveCategory, deleteCategory, pushToast } = useAppStore();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  // Dish editor modal
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [dishModalOpen, setDishModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [categoryId, setCategoryId] = useState(state.categories[0]?.id || '');
  const [price, setPrice] = useState('250');
  const [isVeg, setIsVeg] = useState(true);
  const [station, setStation] = useState<KitchenStation>('Kitchen');
  const [prepTimeMin, setPrepTimeMin] = useState('15');
  const [spiceLevel, setSpiceLevel] = useState<0 | 1 | 2 | 3>(1);
  const [imageUrl, setImageUrl] = useState(IMG_BIRYANI);
  const [description, setDescription] = useState('');
  const [descriptionTe, setDescriptionTe] = useState('');
  const [isBestseller, setIsBestseller] = useState(false);
  const [autoSoldOut, setAutoSoldOut] = useState(true);
  const [addons, setAddons] = useState<DishAddon[]>([]);
  const [recipe, setRecipe] = useState<RecipeItem[]>([]);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catNameTe, setCatNameTe] = useState('');
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  const openDishModal = (dish: Dish | null) => {
    setEditingDish(dish);
    if (dish) {
      setName(dish.name);
      setNameTe(dish.nameTe);
      setCategoryId(dish.categoryId);
      setPrice(String(dish.price));
      setIsVeg(dish.isVeg);
      setStation(dish.station);
      setPrepTimeMin(String(dish.prepTimeMin));
      setSpiceLevel(dish.spiceLevel);
      setImageUrl(dish.imageUrl);
      setDescription(dish.description);
      setDescriptionTe(dish.descriptionTe);
      setIsBestseller(Boolean(dish.isBestseller));
      setAutoSoldOut(dish.autoSoldOut ?? true);
      setAddons(dish.addons);
      setRecipe(dish.recipe);
    } else {
      setName('');
      setNameTe('');
      setCategoryId(state.categories[0]?.id || '');
      setPrice('220');
      setIsVeg(true);
      setStation('Kitchen');
      setPrepTimeMin('15');
      setSpiceLevel(1);
      setImageUrl(IMG_BIRYANI);
      setDescription('');
      setDescriptionTe('');
      setIsBestseller(false);
      setAutoSoldOut(true);
      setAddons([]);
      setRecipe([]);
    }
    setDishModalOpen(true);
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      pushToast('Dish name is required.', 'warning');
      return;
    }
    saveDish({
      id: editingDish?.id,
      categoryId,
      name: name.trim(),
      nameTe: nameTe.trim(),
      description: description.trim(),
      descriptionTe: descriptionTe.trim(),
      price: Math.max(1, Number(price) || 0),
      isVeg,
      station,
      prepTimeMin: Math.max(1, Number(prepTimeMin) || 10),
      spiceLevel,
      imageUrl: imageUrl.trim() || IMG_BIRYANI,
      addons: addons.filter((a) => a.name.trim()),
      inStock: editingDish ? editingDish.inStock : true,
      isAvailable: editingDish ? editingDish.inStock : true,
      autoSoldOut,
      isBestseller,
      recipe: recipe.filter((r) => r.ingredientId && r.qtyPerUnit > 0),
    });
    setDishModalOpen(false);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    saveCategory({
      id: editingCat?.id,
      name: catName.trim(),
      nameTe: catNameTe.trim() || catName.trim(),
      sortOrder: editingCat?.sortOrder || state.categories.length + 1,
    });
    setCatModalOpen(false);
    setEditingCat(null);
    setCatName('');
    setCatNameTe('');
  };

  const filtered = state.dishes.filter((d) => {
    if (catFilter !== 'all' && d.categoryId !== catFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return `${d.name} ${d.nameTe} ${d.station}`.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Menu Editor</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Stock toggles sync instantly with Guest QR Menu and Online Store.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingCat(null);
              setCatName('');
              setCatNameTe('');
              setCatModalOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
          >
            <Plus className="h-4 w-4" />
            Category
          </button>
          <button
            type="button"
            onClick={() => openDishModal(null)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F]"
          >
            <Plus className="h-4 w-4" />
            Add Dish
          </button>
        </div>
      </div>

      {/* Category Management Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
            catFilter === 'all' ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]' : 'bg-white text-zinc-700 border-zinc-200'
          }`}
        >
          All Categories ({state.dishes.length})
        </button>
        {state.categories.map((cat) => (
          <div key={cat.id} className="inline-flex items-center rounded-lg border border-zinc-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setCatFilter(cat.id)}
              className={`h-9 px-3 text-xs font-semibold transition ${
                catFilter === cat.id ? 'bg-[#0F3D2E] text-white' : 'text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {cat.name}
            </button>
            <button
              type="button"
              title="Edit category"
              onClick={() => {
                setEditingCat(cat);
                setCatName(cat.name);
                setCatNameTe(cat.nameTe);
                setCatModalOpen(true);
              }}
              className="h-9 px-2 border-l border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50"
            >
              <Pencil className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search dishes, station, Telugu name…"
          className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-xs focus:border-[#0F3D2E] focus:outline-none"
        />
      </div>

      {/* Menu Table */}
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
            <tr>
              <th className="px-4 py-3">Dish</th>
              <th className="px-4 py-3">Category / Station</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3">Recipe Links</th>
              <th className="px-4 py-3">Availability</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.map((dish) => {
              const cat = state.categories.find((c) => c.id === dish.categoryId);
              return (
                <tr key={dish.id} className="hover:bg-zinc-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                        <SafeDishImage src={dish.imageUrl} alt={dish.name} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-zinc-900">
                          <FssaiMark isVeg={dish.isVeg} size="sm" />
                          <span className="truncate">{dish.name}</span>
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">{dish.nameTe}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-zinc-700">
                    <div>{cat?.name || '—'}</div>
                    <div className="text-[11px] text-zinc-500">{dish.station} · {dish.prepTimeMin}m</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-zinc-900 tabular-nums">
                    {formatINR(dish.price)}
                  </td>
                  <td className="px-4 py-3 text-zinc-600 tabular-nums">
                    {dish.recipe.length > 0 ? `${dish.recipe.length} ingredient(s)` : 'Unlinked'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleDishStock(dish.id)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                        dish.inStock
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {dish.inStock ? 'In Stock' : 'Sold Out'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openDishModal(dish)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
                        aria-label="Edit dish"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDish(dish.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-red-600 hover:bg-red-50"
                        aria-label="Delete dish"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Dish CRUD Modal */}
      <PortalModal
        open={dishModalOpen}
        onClose={() => setDishModalOpen(false)}
        title={editingDish ? `Edit ${editingDish.name}` : 'Add New Dish'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveDish} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Dish Name (EN) *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Second Language (Telugu)</label>
              <input
                type="text"
                value={nameTe}
                onChange={(e) => setNameTe(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-2.5 text-xs font-semibold"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Price (₹)</label>
              <input
                type="number"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Station</label>
              <select
                value={station}
                onChange={(e) => setStation(e.target.value as KitchenStation)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-2.5 text-xs font-semibold"
              >
                {STATIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Prep (min)</label>
              <input
                type="number"
                value={prepTimeMin}
                onChange={(e) => setPrepTimeMin(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={isVeg} onChange={(e) => setIsVeg(e.target.checked)} className="h-4 w-4 accent-emerald-700" />
              Vegetarian (FSSAI Green)
            </label>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={isBestseller} onChange={(e) => setIsBestseller(e.target.checked)} className="h-4 w-4 accent-[#EA580C]" />
              Mark as Bestseller
            </label>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={autoSoldOut} onChange={(e) => setAutoSoldOut(e.target.checked)} className="h-4 w-4 accent-[#0F3D2E]" />
              Auto Sold-Out at 0 Stock
            </label>
            <label className="inline-flex items-center gap-2 font-semibold">
              Spice Level:
              <select
                value={spiceLevel}
                onChange={(e) => setSpiceLevel(Number(e.target.value) as 0 | 1 | 2 | 3)}
                className="h-8 rounded-lg border border-zinc-200 px-2 text-xs"
              >
                <option value={0}>Mild (0)</option>
                <option value={1}>Light (1)</option>
                <option value={2}>Medium (2)</option>
                <option value={3}>Hot (3)</option>
              </select>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Image URL</label>
            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Description (EN)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
            />
          </div>

          {/* Add-ons Builder */}
          <div className="border-t border-zinc-200 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-800">Customizable Add-ons</span>
              <button
                type="button"
                onClick={() => setAddons((p) => [...p, { id: uid('ad'), name: '', price: 30 }])}
                className="text-xs font-bold text-[#0F3D2E] hover:underline"
              >
                + Add option
              </button>
            </div>
            {addons.map((ad, idx) => (
              <div key={ad.id} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Add-on name"
                  value={ad.name}
                  onChange={(e) =>
                    setAddons((p) => p.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                  }
                  className="h-9 flex-1 rounded-lg border border-zinc-200 px-2.5 text-xs"
                />
                <input
                  type="number"
                  placeholder="₹"
                  value={ad.price}
                  onChange={(e) =>
                    setAddons((p) => p.map((x, i) => (i === idx ? { ...x, price: Number(e.target.value) || 0 } : x)))
                  }
                  className="h-9 w-24 rounded-lg border border-zinc-200 px-2.5 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setAddons((p) => p.filter((_, i) => i !== idx))}
                  className="h-9 w-9 flex items-center justify-center rounded-lg border border-zinc-200 text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Recipe Auto-Deduction Builder */}
          <div className="border-t border-zinc-200 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-800">Recipe Ingredients (Auto-deducted per unit sold)</span>
              <button
                type="button"
                onClick={() =>
                  setRecipe((p) => [...p, { ingredientId: state.ingredients[0]?.id || '', qtyPerUnit: 0.1 }])
                }
                className="text-xs font-bold text-[#0F3D2E] hover:underline"
              >
                + Link ingredient
              </button>
            </div>
            {recipe.map((rec, idx) => {
              const ing = state.ingredients.find((x) => x.id === rec.ingredientId);
              return (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={rec.ingredientId}
                    onChange={(e) =>
                      setRecipe((p) => p.map((x, i) => (i === idx ? { ...x, ingredientId: e.target.value } : x)))
                    }
                    className="h-9 flex-1 rounded-lg border border-zinc-200 px-2 text-xs"
                  >
                    {state.ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={rec.qtyPerUnit}
                    onChange={(e) =>
                      setRecipe((p) =>
                        p.map((x, i) => (i === idx ? { ...x, qtyPerUnit: Number(e.target.value) || 0 } : x))
                      )
                    }
                    className="h-9 w-24 rounded-lg border border-zinc-200 px-2 font-mono text-xs"
                  />
                  <span className="text-[11px] text-zinc-500 w-8">{ing?.unit}</span>
                  <button
                    type="button"
                    onClick={() => setRecipe((p) => p.filter((_, i) => i !== idx))}
                    className="h-9 w-9 flex items-center justify-center rounded-lg border border-zinc-200 text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#0F3D2E] text-sm font-bold text-white hover:bg-[#14533F]"
          >
            {editingDish ? 'Save Dish Changes' : 'Add Dish to Menu'}
          </button>
        </form>
      </PortalModal>

      {/* Category Modal */}
      <PortalModal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'Add Category'}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Category Name (EN)</label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Second Language (Telugu)</label>
            <input
              type="text"
              value={catNameTe}
              onChange={(e) => setCatNameTe(e.target.value)}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            {editingCat && (
              <button
                type="button"
                onClick={() => {
                  deleteCategory(editingCat.id);
                  setCatModalOpen(false);
                }}
                className="h-10 rounded-xl border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-50"
              >
                Delete
              </button>
            )}
            <button
              type="submit"
              className="h-10 flex-1 rounded-xl bg-[#0F3D2E] text-xs font-bold text-white hover:bg-[#14533F]"
            >
              Save Category
            </button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
};
