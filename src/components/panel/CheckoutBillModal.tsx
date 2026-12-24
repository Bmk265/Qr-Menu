import React, { useMemo, useState } from 'react';
import { QrCode, Split, Lock, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Bill, PaymentMethod, SplitPaymentEntry } from '../../store/types';
import { buildUpiLink, formatINR, nightsBetween } from '../../utils/format';
import { PortalModal } from '../shared/PortalModal';
import { UpiQrCode } from '../shared/UpiQrCode';
import { ThermalReceipt } from '../shared/ThermalReceipt';

interface CheckoutBillModalProps {
  open: boolean;
  onClose: () => void;
  targetType: Bill['targetType'];
  targetId: string;
  targetLabel: string;
  orderIds: string[];
  includeRoomStay?: boolean;
  customerName?: string;
  customerPhone?: string;
}

export const CheckoutBillModal: React.FC<CheckoutBillModalProps> = ({
  open,
  onClose,
  targetType,
  targetId,
  targetLabel,
  orderIds,
  includeRoomStay = false,
  customerName,
  customerPhone,
}) => {
  const { state, currentStaff, settleTargetBill, pushToast } = useAppStore();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [discountInput, setDiscountInput] = useState<string>('0');
  const [splitMode, setSplitMode] = useState(false);
  const [splitA, setSplitA] = useState<{ method: PaymentMethod; amount: string }>({
    method: 'UPI',
    amount: '',
  });
  const [splitB, setSplitB] = useState<{ method: PaymentMethod; amount: string }>({
    method: 'Cash',
    amount: '',
  });
  const [settledBill, setSettledBill] = useState<Bill | null>(null);

  const canDiscount = currentStaff?.permissions.canDiscount ?? false;

  const summary = useMemo(() => {
    const orders = state.orders.filter((o) => orderIds.includes(o.id));
    let foodSubtotal = 0;
    let deliveryFee = 0;
    for (const o of orders) {
      foodSubtotal += o.subtotal;
      deliveryFee += o.deliveryFee;
    }

    let roomCharge = 0;
    let roomNights = 0;
    let extrasTotal = 0;
    const room = targetType === 'room' ? state.rooms.find((r) => r.id === targetId) : undefined;
    if (includeRoomStay && room) {
      if (room.checkIn && room.checkOut) {
        roomNights = nightsBetween(room.checkIn, room.checkOut);
        roomCharge = roomNights * room.nightlyRate;
      }
      extrasTotal = room.extras.reduce((s, e) => s + e.amount, 0);
    }

    const subtotal = foodSubtotal + roomCharge + extrasTotal;
    const discountNum = canDiscount ? Math.min(subtotal, Math.max(0, Number(discountInput) || 0)) : 0;
    const taxable = Math.max(0, subtotal - discountNum);
    const gstAmount = Math.round(((taxable * state.settings.gstRate) / 100) * 100) / 100;
    const cgst = Math.round((gstAmount / 2) * 100) / 100;
    const sgst = Math.round((gstAmount - cgst) * 100) / 100;
    const grandTotal = Math.round((taxable + gstAmount + deliveryFee) * 100) / 100;

    return {
      orders,
      room,
      foodSubtotal,
      roomCharge,
      roomNights,
      extrasTotal,
      deliveryFee,
      subtotal,
      discountNum,
      gstAmount,
      cgst,
      sgst,
      grandTotal,
    };
  }, [state.orders, state.rooms, state.settings.gstRate, orderIds, targetType, targetId, includeRoomStay, discountInput, canDiscount]);

  const upiUri = useMemo(
    () => buildUpiLink(state.settings.upiId, state.settings.businessName, summary.grandTotal, targetLabel),
    [state.settings.upiId, state.settings.businessName, summary.grandTotal, targetLabel]
  );

  const handleClose = () => {
    setSettledBill(null);
    setSplitMode(false);
    setDiscountInput('0');
    onClose();
  };

  const handleSettle = () => {
    let splitPayments: SplitPaymentEntry[] | undefined;
    if (splitMode) {
      const a = Number(splitA.amount) || 0;
      const b = Number(splitB.amount) || 0;
      if (Math.abs(a + b - summary.grandTotal) > 1) {
        pushToast(`Split amounts must equal ${formatINR(summary.grandTotal)}.`, 'warning');
        return;
      }
      splitPayments = [
        { method: splitA.method, amount: a },
        { method: splitB.method, amount: b },
      ].filter((x) => x.amount > 0);
    }

    const bill = settleTargetBill({
      targetType,
      targetId,
      targetLabel,
      orderIds,
      discount: summary.discountNum,
      paymentMethod: splitMode ? splitA.method : paymentMethod,
      splitPayments,
      customerName: customerName || summary.room?.currentGuestName,
      customerPhone: customerPhone || summary.room?.currentGuestPhone,
      includeRoomStay,
    });
    setSettledBill(bill);
  };

  const enableSplit = () => {
    const next = !splitMode;
    setSplitMode(next);
    if (next) {
      const half = Math.round((summary.grandTotal / 2) * 100) / 100;
      const rest = Math.round((summary.grandTotal - half) * 100) / 100;
      setSplitA({ method: 'UPI', amount: String(half) });
      setSplitB({ method: 'Cash', amount: String(rest) });
    }
  };

  return (
    <PortalModal
      open={open}
      onClose={handleClose}
      title={settledBill ? `Invoice ${settledBill.invoiceNumber}` : `Settle Bill — ${targetLabel}`}
      subtitle={
        settledBill
          ? 'Payment recorded. Preview and print 58mm/80mm GST thermal invoice.'
          : `${summary.orders.length} active order(s)${includeRoomStay ? ' + Room Stay & Extras' : ''}`
      }
      maxWidth="max-w-2xl"
    >
      {settledBill ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 print-hide">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
            <span>
              Settled <span className="font-mono font-bold">{formatINR(settledBill.grandTotal)}</span> successfully.
            </span>
          </div>
          <ThermalReceipt bill={settledBill} settings={state.settings} />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Bill Breakdown */}
          <div className="md:col-span-7 space-y-4">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-2 text-sm tabular-nums">
              {includeRoomStay && summary.room && summary.roomCharge > 0 && (
                <div className="flex justify-between text-zinc-800 font-medium">
                  <span>
                    Room {summary.room.number} ({summary.roomNights} night{summary.roomNights > 1 ? 's' : ''})
                  </span>
                  <span className="font-mono">{formatINR(summary.roomCharge)}</span>
                </div>
              )}
              {summary.foodSubtotal > 0 && (
                <div className="flex justify-between text-zinc-700">
                  <span>Food &amp; Beverages ({summary.orders.length} order)</span>
                  <span className="font-mono">{formatINR(summary.foodSubtotal)}</span>
                </div>
              )}
              {includeRoomStay && summary.extrasTotal > 0 && (
                <div className="flex justify-between text-zinc-700">
                  <span>Room Extras</span>
                  <span className="font-mono">{formatINR(summary.extrasTotal)}</span>
                </div>
              )}
              {summary.deliveryFee > 0 && (
                <div className="flex justify-between text-zinc-700">
                  <span>Delivery Charge</span>
                  <span className="font-mono">{formatINR(summary.deliveryFee)}</span>
                </div>
              )}

              {/* Role-gated Discount */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700">
                  {!canDiscount && <Lock className="h-3.5 w-3.5 text-zinc-400" />}
                  Discount (₹)
                </label>
                {canDiscount ? (
                  <input
                    type="number"
                    min={0}
                    max={summary.subtotal}
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    className="h-9 w-28 rounded-lg border border-zinc-300 bg-white px-2.5 text-right font-mono text-sm focus:border-[#0F3D2E] focus:outline-none"
                  />
                ) : (
                  <span className="text-xs text-zinc-400">Owner / Manager only</span>
                )}
              </div>

              <div className="flex justify-between text-xs text-zinc-500 pt-1">
                <span>CGST ({(state.settings.gstRate / 2).toFixed(1)}%)</span>
                <span className="font-mono">{formatINR(summary.cgst)}</span>
              </div>
              <div className="flex justify-between text-xs text-zinc-500">
                <span>SGST ({(state.settings.gstRate / 2).toFixed(1)}%)</span>
                <span className="font-mono">{formatINR(summary.sgst)}</span>
              </div>

              <div className="flex justify-between pt-2.5 border-t border-zinc-300 text-base font-bold text-zinc-900">
                <span>Grand Total</span>
                <span className="font-mono text-[#0F3D2E]">{formatINR(summary.grandTotal)}</span>
              </div>
            </div>

            {/* Payment Mode & Split Toggle */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-700">Payment Method</span>
                <button
                  type="button"
                  onClick={enableSplit}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition ${
                    splitMode
                      ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  <Split className="h-3.5 w-3.5" />
                  {splitMode ? 'Split Bill Active' : 'Split Bill'}
                </button>
              </div>

              {!splitMode ? (
                <div className="grid grid-cols-3 gap-2">
                  {(['UPI', 'Cash', 'Card'] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`h-11 rounded-xl border text-xs font-bold transition ${
                        paymentMethod === m
                          ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-2 rounded-xl border border-zinc-200 p-3 bg-white">
                  {[
                    { state: splitA, setter: setSplitA, label: 'Payment 1' },
                    { state: splitB, setter: setSplitB, label: 'Payment 2' },
                  ].map((row, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={row.state.method}
                        onChange={(e) => row.setter({ ...row.state, method: e.target.value as PaymentMethod })}
                        className="h-10 rounded-lg border border-zinc-200 px-2.5 text-xs font-semibold"
                      >
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                      </select>
                      <input
                        type="number"
                        value={row.state.amount}
                        onChange={(e) => row.setter({ ...row.state, amount: e.target.value })}
                        placeholder={row.label}
                        className="h-10 flex-1 rounded-lg border border-zinc-200 px-3 text-right font-mono text-sm"
                      />
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={summary.grandTotal <= 0}
                onClick={handleSettle}
                className="h-12 w-full rounded-xl bg-[#EA580C] text-sm font-bold text-white hover:bg-[#C2410C] disabled:bg-zinc-200 disabled:text-zinc-400 transition tabular-nums"
              >
                Confirm Payment &amp; Generate Invoice • {formatINR(summary.grandTotal)}
              </button>
            </div>
          </div>

          {/* Right: Live UPI QR Code */}
          <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3D2E] mb-3">
              <QrCode className="h-4 w-4" />
              Scan to Pay via UPI
            </div>
            <UpiQrCode value={upiUri} size={172} label={state.settings.upiId} />
            <div className="mt-2 font-mono text-base font-bold text-zinc-900 tabular-nums">
              {formatINR(summary.grandTotal)}
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              Works with GPay, PhonePe, Paytm, BHIM
            </p>
          </div>
        </div>
      )}
    </PortalModal>
  );
};
