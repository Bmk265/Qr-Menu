import React, { useEffect, useState } from 'react';
import { Minus, Plus, X, Clock } from 'lucide-react';
import { Dish, DishAddon, Language } from '../../store/types';
import { formatINR } from '../../utils/format';
import { FssaiMark, SafeDishImage, SpiceIndicator } from './Badges';
import { PortalModal } from './PortalModal';

interface DishCustomizeModalProps {
  dish: Dish | null;
  lang: Language;
  onClose: () => void;
  onAdd: (payload: {
    dish: Dish;
    addons: DishAddon[];
    qty: number;
    note: string;
    unitTotal: number;
  }) => void;
}

export const DishCustomizeModal: React.FC<DishCustomizeModalProps> = ({
  dish,
  lang,
  onClose,
  onAdd,
}) => {
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    setSelectedAddonIds([]);
    setQty(1);
    setNote('');
  }, [dish?.id]);

  if (!dish) return null;

  const selectedAddons = dish.addons.filter((a) => selectedAddonIds.includes(a.id));
  const addonsSum = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const unitTotal = dish.price + addonsSum;
  const lineTotal = unitTotal * qty;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const title = lang === 'te' && dish.nameTe ? dish.nameTe : dish.name;
  const desc = lang === 'te' && dish.descriptionTe ? dish.descriptionTe : dish.description;

  const footer = (
    <div className="flex items-center gap-3">
      {/* Touch-safe Qty Stepper */}
      <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-zinc-50">
        <button
          type="button"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          aria-label="Decrease quantity"
          className="flex h-11 w-11 items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-l-xl active:scale-95 transition"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[32px] text-center font-mono text-sm font-bold text-zinc-900 tabular-nums">
          {qty}
        </span>
        <button
          type="button"
          onClick={() => setQty((q) => Math.min(25, q + 1))}
          aria-label="Increase quantity"
          className="flex h-11 w-11 items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-r-xl active:scale-95 transition"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        disabled={!dish.inStock}
        onClick={() => {
          onAdd({ dish, addons: selectedAddons, qty, note: note.trim(), unitTotal });
          onClose();
        }}
        className="flex-1 h-12 rounded-xl bg-[#EA580C] px-4 text-sm font-bold text-white hover:bg-[#C2410C] disabled:bg-zinc-300 disabled:text-zinc-500 active:scale-[0.98] transition tabular-nums whitespace-nowrap"
      >
        {dish.inStock
          ? `${lang === 'te' ? 'జోడించు' : 'ADD'} • ${formatINR(lineTotal)}`
          : lang === 'te'
            ? 'అందుబాటులో లేదు'
            : 'SOLD OUT'}
      </button>
    </div>
  );

  return (
    <PortalModal
      open={Boolean(dish)}
      onClose={onClose}
      variant="sheet"
      maxWidth="max-w-lg"
      hideHeader
      footer={footer}
    >
      {/* Hero image + close button */}
      <div className="relative h-52 sm:h-60 w-full bg-zinc-100 overflow-hidden">
        <SafeDishImage src={dish.imageUrl} alt={title} className="h-full w-full object-cover" />
        <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/45 to-transparent pointer-events-none" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dish details"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-zinc-900 shadow-md hover:bg-white active:scale-95 transition"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Body content */}
      <div className="p-5 space-y-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <FssaiMark isVeg={dish.isVeg} size="md" />
            <span>{dish.isVeg ? (lang === 'te' ? 'వెజ్' : 'Veg') : lang === 'te' ? 'నాన్-వెజ్' : 'Non-Veg'}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              {dish.prepTimeMin} min
            </span>
            {dish.spiceLevel > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <SpiceIndicator level={dish.spiceLevel} />
              </>
            )}
          </div>

          <div className="mt-2 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold text-zinc-900 leading-snug">{title}</h3>
              {lang === 'en' && dish.nameTe && (
                <p className="text-xs text-zinc-500 mt-0.5">{dish.nameTe}</p>
              )}
              {lang === 'te' && (
                <p className="text-xs text-zinc-500 mt-0.5">{dish.name}</p>
              )}
            </div>
            <div className="font-mono text-lg font-bold text-[#0F3D2E] tabular-nums shrink-0">
              {formatINR(dish.price)}
            </div>
          </div>

          <p className="mt-2.5 text-sm text-zinc-600 leading-relaxed">{desc}</p>
        </div>

        {/* Add-ons */}
        {dish.addons.length > 0 && (
          <div className="border-t border-zinc-200 pt-4">
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="font-display text-sm font-bold text-zinc-900">
                {lang === 'te' ? 'అదనపు ఎంపికలు' : 'Customize with Add-ons'}
              </h4>
              <span className="text-xs text-zinc-500">{lang === 'te' ? 'ఐచ్ఛికం' : 'Optional'}</span>
            </div>

            <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 overflow-hidden">
              {dish.addons.map((addon) => {
                const checked = selectedAddonIds.includes(addon.id);
                return (
                  <label
                    key={addon.id}
                    className={`flex min-h-[48px] cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 transition ${
                      checked ? 'bg-emerald-50/70' : 'bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddon(addon.id)}
                        className="h-5 w-5 rounded border-zinc-300 text-[#0F3D2E] focus:ring-[#0F3D2E] accent-[#0F3D2E]"
                      />
                      <span className="text-sm font-medium text-zinc-900 truncate">
                        {lang === 'te' && addon.nameTe ? addon.nameTe : addon.name}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-zinc-700 tabular-nums shrink-0">
                      +{formatINR(addon.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Cooking note */}
        <div className="border-t border-zinc-200 pt-4">
          <label htmlFor="dish-note-input" className="block font-display text-sm font-bold text-zinc-900 mb-2">
            {lang === 'te' ? 'వంట సూచనలు' : 'Cooking Instructions'}
          </label>
          <textarea
            id="dish-note-input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              lang === 'te'
                ? 'ఉదా: తక్కువ కారం, అదనపు ఉల్లిపాయలు...'
                : 'e.g. Less spicy, no onion, extra crisp...'
            }
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#0F3D2E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/15"
          />
        </div>
      </div>
    </PortalModal>
  );
};
