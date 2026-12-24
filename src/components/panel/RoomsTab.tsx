import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  BedDouble,
  ReceiptText,
  LogIn,
  LogOut,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { BookingChannel, HotelRoom, RoomBooking } from '../../store/types';
import { formatDateInput, formatINR, nightsBetween } from '../../utils/format';
import { FLOOR_STATUS_META } from '../shared/Badges';
import { PortalModal } from '../shared/PortalModal';
import { CheckoutBillModal } from './CheckoutBillModal';

const CHANNELS: BookingChannel[] = ['Direct', 'Airbnb', 'Booking.com', 'Agoda', 'MakeMyTrip'];

function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export const RoomsTab: React.FC = () => {
  const {
    state,
    addOrUpdateBooking,
    updateBookingStatus,
    deleteBooking,
    addRoomExtra,
    removeRoomExtra,
    pushToast,
  } = useAppStore();

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bkRoomId, setBkRoomId] = useState(state.rooms[0]?.id || '');
  const [bkGuestName, setBkGuestName] = useState('');
  const [bkGuestPhone, setBkGuestPhone] = useState('');
  const [bkCheckIn, setBkCheckIn] = useState(formatDateInput(new Date()));
  const [bkCheckOut, setBkCheckOut] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return formatDateInput(d);
  });
  const [bkChannel, setBkChannel] = useState<BookingChannel>('Direct');
  const [bkStatus, setBkStatus] = useState<RoomBooking['status']>('confirmed');

  // Extra charge modal
  const [extraRoom, setExtraRoom] = useState<HotelRoom | null>(null);
  const [extraLabel, setExtraLabel] = useState('');
  const [extraAmt, setExtraAmt] = useState('');

  // Combined room checkout
  const [checkoutRoom, setCheckoutRoom] = useState<HotelRoom | null>(null);

  // Detect double-booking conflicts across active bookings
  const conflictBookingIds = useMemo(() => {
    const conflicts = new Set<string>();
    const active = state.bookings.filter((b) => b.status === 'confirmed' || b.status === 'checked_in');
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        if (a.roomId === b.roomId && rangesOverlap(a.checkIn, a.checkOut, b.checkIn, b.checkOut)) {
          conflicts.add(a.id);
          conflicts.add(b.id);
        }
      }
    }
    return conflicts;
  }, [state.bookings]);

  const calendarDays = useMemo(() => {
    const days: string[] = [];
    const base = new Date();
    for (let i = -1; i <= 5; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      days.push(formatDateInput(d));
    }
    return days;
  }, []);

  const handleSaveBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const room = state.rooms.find((r) => r.id === bkRoomId);
    if (!room) return;
    if (bkCheckOut <= bkCheckIn) {
      pushToast('Check-out date must be after check-in date.', 'warning');
      return;
    }
    addOrUpdateBooking({
      roomId: room.id,
      guestName: bkGuestName.trim(),
      guestPhone: bkGuestPhone.trim(),
      checkIn: bkCheckIn,
      checkOut: bkCheckOut,
      channel: bkChannel,
      status: bkStatus,
      nightlyRate: room.nightlyRate,
    });
    setBookingModalOpen(false);
    setBkGuestName('');
    setBkGuestPhone('');
  };

  const handleAddExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraRoom || !extraLabel.trim()) return;
    const amt = Number(extraAmt);
    if (!amt || amt <= 0) return;
    addRoomExtra(extraRoom.id, extraLabel.trim(), amt);
    setExtraLabel('');
    setExtraAmt('');
    setExtraRoom(null);
  };

  const getRoomActiveOrders = (roomId: string) =>
    state.orders.filter(
      (o) => o.targetType === 'room' && o.targetId === roomId && o.status !== 'paid' && o.status !== 'cancelled'
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Hotel Rooms &amp; Bookings</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Room service QR orders attach automatically to each room&apos;s combined checkout invoice.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBookingModalOpen(true)}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F]"
        >
          <Plus className="h-4 w-4" />
          New Booking
        </button>
      </div>

      {/* OTA Channel Sync Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-zinc-900">Channel Sync (Preview):</span>
          {CHANNELS.filter((c) => c !== 'Direct').map((ch) => (
            <span key={ch} className="text-zinc-600">
              {ch} · <span className="font-medium text-emerald-700">Mapped</span>
            </span>
          ))}
        </div>
        {conflictBookingIds.size > 0 && (
          <span className="inline-flex items-center gap-1.5 font-bold text-red-700">
            <AlertTriangle className="h-4 w-4" />
            Double-booking conflict detected!
          </span>
        )}
      </div>

      {/* Room Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {state.rooms.map((room) => {
          const meta = FLOOR_STATUS_META[room.status];
          const roomOrders = getRoomActiveOrders(room.id);
          const foodTotal = roomOrders.reduce((s, o) => s + o.grandTotal, 0);
          const extrasTotal = room.extras.reduce((s, e) => s + e.amount, 0);
          const nights = room.checkIn && room.checkOut ? nightsBetween(room.checkIn, room.checkOut) : 0;
          const stayTotal = nights * room.nightlyRate;
          const hasConflict = state.bookings.some(
            (b) => b.roomId === room.id && conflictBookingIds.has(b.id)
          );

          return (
            <div
              key={room.id}
              className={`flex flex-col rounded-2xl border p-4 bg-white space-y-3 ${
                hasConflict ? 'border-red-400 ring-1 ring-red-200' : 'border-zinc-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <BedDouble className="h-4 w-4 text-[#0F3D2E]" />
                    <h3 className="font-display text-lg font-bold text-zinc-900">Room {room.number}</h3>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {room.type} · Floor {room.floor} · <span className="font-mono">{formatINR(room.nightlyRate)}/night</span>
                  </p>
                </div>
                <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.bg} ${meta.text} ${meta.border}`}>
                  {meta.label}
                </span>
              </div>

              {hasConflict && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Overlapping OTA reservations on this room
                </div>
              )}

              {room.currentGuestName ? (
                <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-3 text-xs space-y-1">
                  <div className="font-bold text-zinc-900">{room.currentGuestName}</div>
                  <div className="text-zinc-600">
                    {room.checkIn} → {room.checkOut} ({nights} night{nights > 1 ? 's' : ''}) · {room.channel}
                  </div>
                  <div className="pt-2 border-t border-zinc-200 space-y-0.5 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Room Stay</span>
                      <span className="font-mono font-semibold">{formatINR(stayTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Room Service Food ({roomOrders.length})</span>
                      <span className="font-mono font-semibold">{formatINR(foodTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Extras ({room.extras.length})</span>
                      <span className="font-mono font-semibold">{formatINR(extrasTotal)}</span>
                    </div>
                  </div>
                  {room.extras.length > 0 && (
                    <div className="pt-1.5 space-y-1">
                      {room.extras.map((ex) => (
                        <div key={ex.id} className="flex items-center justify-between text-[11px] text-zinc-600">
                          <span className="truncate">{ex.label}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="font-mono">{formatINR(ex.amount)}</span>
                            <button
                              type="button"
                              onClick={() => removeRoomExtra(room.id, ex.id)}
                              className="text-red-600 hover:underline ml-1"
                              aria-label="Remove extra"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-zinc-200 py-6 text-center text-xs text-zinc-400">
                  Room available for check-in
                </div>
              )}

              <div className="mt-auto flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setExtraRoom(room)}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Extra
                </button>
                <button
                  type="button"
                  disabled={!room.currentGuestName && roomOrders.length === 0}
                  onClick={() => setCheckoutRoom(room)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#EA580C] px-3 text-xs font-bold text-white hover:bg-[#C2410C] disabled:bg-zinc-200 disabled:text-zinc-500"
                >
                  <ReceiptText className="h-3.5 w-3.5" />
                  Combined Checkout
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Simple 7-Day Booking Calendar Matrix */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-zinc-900">7-Day Occupancy Calendar</h2>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
              <tr>
                <th className="px-4 py-3 w-36">Room</th>
                {calendarDays.map((d) => (
                  <th key={d} className="px-2 py-3 text-center font-mono">
                    {d.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {state.rooms.map((room) => (
                <tr key={room.id}>
                  <td className="px-4 py-3 font-bold text-zinc-900">
                    {room.number} <span className="font-normal text-zinc-500">· {room.type}</span>
                  </td>
                  {calendarDays.map((day) => {
                    const hits = state.bookings.filter(
                      (b) =>
                        b.roomId === room.id &&
                        (b.status === 'confirmed' || b.status === 'checked_in') &&
                        day >= b.checkIn &&
                        day < b.checkOut
                    );
                    const isConflict = hits.length > 1;
                    return (
                      <td key={day} className="px-1.5 py-2 text-center align-middle">
                        {hits.length === 0 ? (
                          <span className="text-[11px] text-zinc-300">Open</span>
                        ) : isConflict ? (
                          <div className="rounded-lg border border-red-300 bg-red-100 px-1.5 py-1 text-[10px] font-bold text-red-800">
                            CONFLICT ({hits.length})
                          </div>
                        ) : (
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-1.5 py-1 text-[10px] font-semibold text-[#0F3D2E] truncate max-w-[110px] mx-auto">
                            {hits[0].guestName.split(' ')[0]} · {hits[0].channel}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bookings List */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-zinc-900">
          Reservations Ledger ({state.bookings.length})
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {state.bookings.map((bk) => {
                const room = state.rooms.find((r) => r.id === bk.roomId);
                const conflict = conflictBookingIds.has(bk.id);
                return (
                  <tr key={bk.id} className={conflict ? 'bg-red-50/60' : 'hover:bg-zinc-50/70'}>
                    <td className="px-4 py-3 font-bold text-zinc-900">Room {room?.number}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900">{bk.guestName}</div>
                      <div className="text-[11px] font-mono text-zinc-500">{bk.guestPhone}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-700">
                      {bk.checkIn} → {bk.checkOut}
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      {bk.channel}
                      {conflict && (
                        <span className="ml-2 font-bold text-red-700">⚠ Conflict</span>
                      )}
                    </td>
                    <td className="px-4 py-3 capitalize font-semibold text-zinc-700">
                      {bk.status.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {bk.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(bk.id, 'checked_in')}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0F3D2E] px-2.5 text-[11px] font-bold text-white"
                          >
                            <LogIn className="h-3 w-3" />
                            Check In
                          </button>
                        )}
                        {bk.status === 'checked_in' && (
                          <button
                            type="button"
                            onClick={() => updateBookingStatus(bk.id, 'checked_out')}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11px] font-bold text-zinc-800"
                          >
                            <LogOut className="h-3 w-3" />
                            Check Out
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteBooking(bk.id)}
                          aria-label="Delete booking"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-red-600 hover:bg-red-50"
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
      </section>

      {/* New Booking Modal */}
      <PortalModal
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        title="New Room Reservation"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveBooking} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Room</label>
            <select
              value={bkRoomId}
              onChange={(e) => setBkRoomId(e.target.value)}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm font-semibold"
            >
              {state.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.number} — {r.type} ({formatINR(r.nightlyRate)}/nt)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Guest Name</label>
              <input
                type="text"
                required
                value={bkGuestName}
                onChange={(e) => setBkGuestName(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Phone</label>
              <input
                type="tel"
                required
                value={bkGuestPhone}
                onChange={(e) => setBkGuestPhone(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Check-In</label>
              <input
                type="date"
                required
                value={bkCheckIn}
                onChange={(e) => setBkCheckIn(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Check-Out</label>
              <input
                type="date"
                required
                value={bkCheckOut}
                onChange={(e) => setBkCheckOut(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Channel</label>
              <select
                value={bkChannel}
                onChange={(e) => setBkChannel(e.target.value as BookingChannel)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-xs font-semibold"
              >
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Status</label>
              <select
                value={bkStatus}
                onChange={(e) => setBkStatus(e.target.value as RoomBooking['status'])}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-xs font-semibold"
              >
                <option value="confirmed">Confirmed</option>
                <option value="checked_in">Check In Now</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#0F3D2E] text-sm font-bold text-white hover:bg-[#14533F]"
          >
            Save Reservation
          </button>
        </form>
      </PortalModal>

      {/* Add Room Extra Modal */}
      <PortalModal
        open={Boolean(extraRoom)}
        onClose={() => setExtraRoom(null)}
        title={`Add Extra Charge — Room ${extraRoom?.number || ''}`}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAddExtra} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Charge Label</label>
            <input
              type="text"
              required
              value={extraLabel}
              onChange={(e) => setExtraLabel(e.target.value)}
              placeholder="e.g. Laundry, Minibar, Early Check-in"
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Amount (₹)</label>
            <input
              type="number"
              min="1"
              required
              value={extraAmt}
              onChange={(e) => setExtraAmt(e.target.value)}
              className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
            />
          </div>
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#0F3D2E] text-sm font-bold text-white"
          >
            Add to Room Bill
          </button>
        </form>
      </PortalModal>

      {checkoutRoom && (
        <CheckoutBillModal
          open={Boolean(checkoutRoom)}
          onClose={() => setCheckoutRoom(null)}
          targetType="room"
          targetId={checkoutRoom.id}
          targetLabel={`Room ${checkoutRoom.number}`}
          orderIds={getRoomActiveOrders(checkoutRoom.id).map((o) => o.id)}
          includeRoomStay={Boolean(checkoutRoom.currentGuestName)}
          customerName={checkoutRoom.currentGuestName}
          customerPhone={checkoutRoom.currentGuestPhone}
        />
      )}
    </div>
  );
};
