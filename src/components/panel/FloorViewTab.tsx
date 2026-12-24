import React, { useMemo, useState } from 'react';
import { Users, BedDouble, QrCode, ReceiptText, Plus, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { FLOOR_STATUS_META, ORDER_STATUS_META } from '../shared/Badges';
import { formatINR } from '../../utils/format';
import { PortalModal } from '../shared/PortalModal';
import { CheckoutBillModal } from './CheckoutBillModal';

export const FloorViewTab: React.FC = () => {
  const {
    state,
    setActiveView,
    setGuestTarget,
    clearTableOrRoom,
  } = useAppStore();

  const [scope, setScope] = useState<'all' | 'tables' | 'rooms'>('all');
  const [selected, setSelected] = useState<{ type: 'table' | 'room'; id: string } | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const selectedTable = selected?.type === 'table' ? state.tables.find((t) => t.id === selected.id) : null;
  const selectedRoom = selected?.type === 'room' ? state.rooms.find((r) => r.id === selected.id) : null;

  const activeOrdersForSelected = useMemo(() => {
    if (!selected) return [];
    return state.orders.filter(
      (o) =>
        o.targetType === selected.type &&
        o.targetId === selected.id &&
        o.status !== 'paid' &&
        o.status !== 'cancelled'
    );
  }, [state.orders, selected]);

  const runningFoodTotal = activeOrdersForSelected.reduce((s, o) => s + o.grandTotal, 0);

  const getRunningInfo = (type: 'table' | 'room', id: string) => {
    const orders = state.orders.filter(
      (o) => o.targetType === type && o.targetId === id && o.status !== 'paid' && o.status !== 'cancelled'
    );
    return {
      count: orders.length,
      total: orders.reduce((s, o) => s + o.grandTotal, 0),
    };
  };

  return (
    <div className="space-y-5">
      {/* Header + Segmented Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Live Floor View</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Tap any table or room to view running bill, add items, print invoice, or clear.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-zinc-200/70 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'tables', label: 'Tables Only' },
              { id: 'rooms', label: 'Rooms Only' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`h-9 rounded-lg px-3.5 text-xs font-bold transition whitespace-nowrap ${
                scope === tab.id ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Status Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600">
        {Object.entries(FLOOR_STATUS_META).map(([key, meta]) => (
          <div key={key} className="inline-flex items-center gap-1.5">
            <span className={`inline-block h-2.5 w-2.5 rounded-sm border ${meta.bg} ${meta.border}`} />
            <span>{meta.label}</span>
          </div>
        ))}
      </div>

      {/* Tables Grid */}
      {(scope === 'all' || scope === 'tables') && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-zinc-900">
            Restaurant Tables ({state.tables.length})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {state.tables.map((table) => {
              const meta = FLOOR_STATUS_META[table.status];
              const info = getRunningInfo('table', table.id);
              return (
                <button
                  key={table.id}
                  type="button"
                  onClick={() => setSelected({ type: 'table', id: table.id })}
                  className={`flex flex-col text-left rounded-2xl border p-4 transition hover:shadow-md active:scale-[0.99] ${meta.bg} ${meta.border}`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <span className="font-display text-xl font-bold text-zinc-900">{table.label}</span>
                    <span className={`text-[11px] font-bold ${meta.text}`}>{meta.label}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600">
                    <Users className="h-3.5 w-3.5" />
                    <span>{table.capacity} seats</span>
                    <span aria-hidden="true">·</span>
                    <span>{table.section}</span>
                  </div>
                  {table.reservedName && (
                    <div className="mt-2 text-xs font-medium text-amber-900 truncate">
                      {table.reservedName} ({table.reservedTime})
                    </div>
                  )}
                  <div className="mt-4 pt-2.5 border-t border-black/10 w-full flex items-center justify-between text-xs tabular-nums">
                    <span className="text-zinc-600">
                      {info.count > 0 ? `${info.count} active order` : 'No active bill'}
                    </span>
                    {info.total > 0 && (
                      <span className="font-mono font-bold text-zinc-900">{formatINR(info.total)}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Rooms Grid */}
      {(scope === 'all' || scope === 'rooms') && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-zinc-900">
            Hotel Rooms ({state.rooms.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {state.rooms.map((room) => {
              const meta = FLOOR_STATUS_META[room.status];
              const info = getRunningInfo('room', room.id);
              const extrasSum = room.extras.reduce((s, e) => s + e.amount, 0);
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelected({ type: 'room', id: room.id })}
                  className={`flex flex-col text-left rounded-2xl border p-4 transition hover:shadow-md active:scale-[0.99] ${meta.bg} ${meta.border}`}
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div>
                      <span className="font-display text-xl font-bold text-zinc-900">
                        Room {room.number}
                      </span>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-600 mt-0.5">
                        <BedDouble className="h-3.5 w-3.5" />
                        <span>{room.type}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{formatINR(room.nightlyRate)}/nt</span>
                      </div>
                    </div>
                    <span className={`text-[11px] font-bold ${meta.text}`}>{meta.label}</span>
                  </div>

                  {room.currentGuestName ? (
                    <div className="mt-3 text-xs text-zinc-800">
                      <div className="font-semibold">{room.currentGuestName}</div>
                      <div className="text-zinc-600">
                        {room.channel} · {room.checkIn} → {room.checkOut}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 text-xs text-zinc-500">Ready for check-in</div>
                  )}

                  <div className="mt-4 pt-2.5 border-t border-black/10 w-full flex items-center justify-between text-xs tabular-nums">
                    <span className="text-zinc-600">
                      F&amp;B: {formatINR(info.total)}
                      {extrasSum > 0 ? ` · Extras: ${formatINR(extrasSum)}` : ''}
                    </span>
                    <span className="font-semibold text-[#0F3D2E]">Manage →</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Slide-Over Detail Drawer */}
      <PortalModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        variant="drawer"
        maxWidth="max-w-md"
        title={
          selectedTable
            ? `Table ${selectedTable.label}`
            : selectedRoom
              ? `Room ${selectedRoom.number}`
              : ''
        }
        subtitle={
          selectedTable
            ? `${selectedTable.section} · ${selectedTable.capacity} seats · ${FLOOR_STATUS_META[selectedTable.status].label}`
            : selectedRoom
              ? `${selectedRoom.type} · ${FLOOR_STATUS_META[selectedRoom.status].label}`
              : ''
        }
        footer={
          selected && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGuestTarget(selected.type, selected.id);
                    setActiveView('guest');
                    setSelected(null);
                  }}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-xs font-bold text-zinc-900 hover:bg-zinc-50"
                >
                  <Plus className="h-4 w-4" />
                  Add Items (QR)
                </button>
                <button
                  type="button"
                  disabled={activeOrdersForSelected.length === 0 && !selectedRoom?.currentGuestName}
                  onClick={() => setCheckoutOpen(true)}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] text-xs font-bold text-white hover:bg-[#C2410C] disabled:bg-zinc-200 disabled:text-zinc-500"
                >
                  <ReceiptText className="h-4 w-4" />
                  Print &amp; Settle Bill
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearTableOrRoom(selected.type, selected.id);
                  setSelected(null);
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-[#0F3D2E] hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4" />
                Checkout / Clear {selected.type === 'table' ? 'Table' : 'Room'}
              </button>
            </div>
          )
        }
      >
        <div className="space-y-5">
          {/* Quick QR Preview Info */}
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#0F3D2E]" />
              <span className="font-medium text-zinc-800">
                QR ordering shortcut active for{' '}
                {selectedTable ? `Table ${selectedTable.label}` : `Room ${selectedRoom?.number}`}
              </span>
            </div>
          </div>

          {selectedRoom?.currentGuestName && (
            <div className="rounded-xl border border-zinc-200 p-3.5 text-xs space-y-1">
              <div className="font-bold text-zinc-900">{selectedRoom.currentGuestName}</div>
              <div className="text-zinc-600">{selectedRoom.currentGuestPhone}</div>
              <div className="text-zinc-500">
                {selectedRoom.checkIn} → {selectedRoom.checkOut} · {selectedRoom.channel}
              </div>
            </div>
          )}

          {/* Active Orders */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-zinc-900">
                Active Orders ({activeOrdersForSelected.length})
              </h3>
              <span className="font-mono text-sm font-bold text-[#0F3D2E] tabular-nums">
                {formatINR(runningFoodTotal)}
              </span>
            </div>

            {activeOrdersForSelected.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-500">
                No active food orders right now.
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeOrdersForSelected.map((o) => {
                  const st = ORDER_STATUS_META[o.status];
                  return (
                    <div key={o.id} className="rounded-xl border border-zinc-200 p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-zinc-900">{o.orderNumber}</span>
                        <span className={`font-bold ${st.text}`}>{st.label}</span>
                      </div>
                      <div className="space-y-1 text-zinc-700">
                        {o.items.map((it) => (
                          <div key={it.id} className="flex justify-between tabular-nums">
                            <span>
                              {it.qty}× {it.name}
                            </span>
                            <span className="font-mono">{formatINR(it.lineTotal)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PortalModal>

      {selected && (
        <CheckoutBillModal
          open={checkoutOpen}
          onClose={() => {
            setCheckoutOpen(false);
            setSelected(null);
          }}
          targetType={selected.type}
          targetId={selected.id}
          targetLabel={selectedTable ? `Table ${selectedTable.label}` : `Room ${selectedRoom?.number}`}
          orderIds={activeOrdersForSelected.map((o) => o.id)}
          includeRoomStay={selected.type === 'room' && Boolean(selectedRoom?.currentGuestName)}
          customerName={selectedRoom?.currentGuestName}
          customerPhone={selectedRoom?.currentGuestPhone}
        />
      )}
    </div>
  );
};
