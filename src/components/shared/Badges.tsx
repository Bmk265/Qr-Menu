import React, { useState } from 'react';
import { Flame, UtensilsCrossed } from 'lucide-react';
import { FloorStatus, OrderStatus } from '../../store/types';

export const FssaiMark: React.FC<{ isVeg: boolean; size?: 'sm' | 'md' }> = ({ isVeg, size = 'sm' }) => {
  const outer = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const inner = size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2';
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${outer} ${
        isVeg ? 'border-emerald-700' : 'border-red-700'
      }`}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span
        className={`rounded-full ${inner} ${isVeg ? 'bg-emerald-700' : 'bg-red-700'}`}
      />
    </span>
  );
};

export const SpiceIndicator: React.FC<{ level: 0 | 1 | 2 | 3 }> = ({ level }) => {
  if (level === 0) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-orange-600" title={`Spice level ${level}/3`}>
      {Array.from({ length: level }).map((_, i) => (
        <Flame key={i} className="h-3 w-3 fill-orange-500 text-orange-600" />
      ))}
    </span>
  );
};

export const SafeDishImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = 'h-full w-full object-cover' }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 to-stone-100 text-emerald-900/50 ${className}`}>
        <UtensilsCrossed className="h-6 w-6" />
        <span className="mt-1 text-[10px] font-medium px-2 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const FLOOR_STATUS_META: Record<
  FloorStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  free: {
    label: 'Free',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
  },
  occupied: {
    label: 'Occupied',
    bg: 'bg-slate-100',
    text: 'text-slate-800',
    border: 'border-slate-300',
  },
  new_order: {
    label: 'New Order',
    bg: 'bg-orange-50',
    text: 'text-orange-800',
    border: 'border-orange-300',
  },
  food_ready: {
    label: 'Food Ready',
    bg: 'bg-teal-50',
    text: 'text-teal-800',
    border: 'border-teal-300',
  },
  bill_requested: {
    label: 'Bill Requested',
    bg: 'bg-red-50',
    text: 'text-red-800',
    border: 'border-red-300',
  },
  reserved: {
    label: 'Reserved',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-300',
  },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; text: string; bg: string; border: string }
> = {
  new: {
    label: 'New',
    text: 'text-orange-800',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
  },
  accepted: {
    label: 'Accepted',
    text: 'text-sky-800',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
  },
  preparing: {
    label: 'Preparing',
    text: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
  },
  ready: {
    label: 'Ready',
    text: 'text-emerald-800',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
  },
  served: {
    label: 'Served',
    text: 'text-indigo-800',
    bg: 'bg-indigo-50',
    border: 'border-indigo-200',
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    text: 'text-violet-800',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
  },
  delivered: {
    label: 'Delivered',
    text: 'text-teal-800',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
  },
  paid: {
    label: 'Paid',
    text: 'text-zinc-600',
    bg: 'bg-zinc-100',
    border: 'border-zinc-200',
  },
  cancelled: {
    label: 'Cancelled',
    text: 'text-red-700',
    bg: 'bg-red-50',
    border: 'border-red-200',
  },
};
