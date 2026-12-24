import React, { useMemo, useState } from 'react';
import { ReceiptText, Download, Eye, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { Bill } from '../../store/types';
import { formatDateShort, formatINR, formatTimeShort } from '../../utils/format';
import { exportToCsv } from '../../utils/csv';
import { PortalModal } from '../shared/PortalModal';
import { ThermalReceipt } from '../shared/ThermalReceipt';
import { CheckoutBillModal } from './CheckoutBillModal';

export const BillingTab: React.FC = () => {
  const { state } = useAppStore();
  const [search, setSearch] = useState('');
  const [previewBill, setPreviewBill] = useState<Bill | null>(null);
  const [activeTarget, setActiveTarget] = useState<{
    targetType: Bill['targetType'];
    targetId: string;
    targetLabel: string;
    orderIds: string[];
    customerName?: string;
    customerPhone?: string;
    includeRoomStay?: boolean;
  } | null>(null);

  // Group open unpaid orders by table/room/order
  const openGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        targetType: Bill['targetType'];
        targetId: string;
        targetLabel: string;
        orderIds: string[];
        total: number;
        customerName?: string;
        customerPhone?: string;
        includeRoomStay?: boolean;
      }
    >();

    for (const o of state.orders) {
      if (o.status === 'paid' || o.status === 'cancelled') continue;
      const key = o.targetType === 'table' || o.targetType === 'room' ? `${o.targetType}:${o.targetId}` : o.id;
      const existing = map.get(key);
      if (existing) {
        existing.orderIds.push(o.id);
        existing.total += o.grandTotal;
      } else {
        map.set(key, {
          key,
          targetType: o.targetType,
          targetId: o.targetId,
          targetLabel: o.targetLabel,
          orderIds: [o.id],
          total: o.grandTotal,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          includeRoomStay: o.targetType === 'room',
        });
      }
    }
    return Array.from(map.values());
  }, [state.orders]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.bills.filter((b) => {
      if (!q) return true;
      return `${b.invoiceNumber} ${b.targetLabel} ${b.customerName || ''} ${b.paymentMethod}`
        .toLowerCase()
        .includes(q);
    });
  }, [state.bills, search]);

  const handleExportBills = () => {
    exportToCsv(
      'deccan-courtyard-bills.csv',
      ['Invoice #', 'Date', 'Reference', 'Customer', 'Phone', 'Payment', 'Subtotal', 'Discount', 'CGST', 'SGST', 'Grand Total'],
      state.bills.map((b) => [
        b.invoiceNumber,
        new Date(b.createdAt).toISOString(),
        b.targetLabel,
        b.customerName || '',
        b.customerPhone || '',
        b.paymentMethod,
        b.subtotal,
        b.discount,
        b.cgst,
        b.sgst,
        b.grandTotal,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Billing &amp; GST Invoices</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Settle running bills with UPI QR, split payment, and 58mm/80mm thermal printing.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportBills}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
        >
          <Download className="h-4 w-4" />
          Export Bills CSV
        </button>
      </div>

      {/* Pending / Open Running Bills */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-zinc-900">
          Open Running Bills ({openGroups.length})
        </h2>
        {openGroups.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">
            All orders are settled.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {openGroups.map((grp) => (
              <div
                key={grp.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4"
              >
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-zinc-900 truncate">
                    {grp.targetLabel}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {grp.orderIds.length} order{grp.orderIds.length > 1 ? 's' : ''}
                    {grp.customerName ? ` · ${grp.customerName}` : ''}
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#0F3D2E] tabular-nums">
                    {formatINR(grp.total)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTarget(grp)}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#EA580C] px-3.5 text-xs font-bold text-white hover:bg-[#C2410C]"
                >
                  <ReceiptText className="h-4 w-4" />
                  Settle
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed GST Invoices Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-zinc-900">
            Settled Invoices ({filteredBills.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice, guest…"
              className="h-10 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-xs focus:border-[#0F3D2E] focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Ref / Guest</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Subtotal</th>
                <th className="px-4 py-3 text-right">GST</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {filteredBills.map((bill) => (
                <tr key={bill.id} className="hover:bg-zinc-50/70 transition">
                  <td className="px-4 py-3 font-mono font-bold text-zinc-900">{bill.invoiceNumber}</td>
                  <td className="px-4 py-3 text-zinc-600">
                    {formatDateShort(bill.createdAt)} · {formatTimeShort(bill.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-zinc-800">
                    {bill.targetLabel}
                    {bill.customerName ? ` · ${bill.customerName}` : ''}
                  </td>
                  <td className="px-4 py-3 font-semibold text-zinc-700">
                    {bill.splitPayments?.length ? 'Split' : bill.paymentMethod}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-zinc-700">{formatINR(bill.subtotal)}</td>
                  <td className="px-4 py-3 text-right font-mono text-zinc-600">{formatINR(bill.gstAmount)}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-[#0F3D2E]">
                    {formatINR(bill.grandTotal)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPreviewBill(bill)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Thermal Receipt Preview Modal */}
      <PortalModal
        open={Boolean(previewBill)}
        onClose={() => setPreviewBill(null)}
        title={`Invoice ${previewBill?.invoiceNumber || ''}`}
        subtitle="Switch between 58mm and 80mm thermal layout before printing"
        maxWidth="max-w-md"
      >
        {previewBill && <ThermalReceipt bill={previewBill} settings={state.settings} />}
      </PortalModal>

      {activeTarget && (
        <CheckoutBillModal
          open={Boolean(activeTarget)}
          onClose={() => setActiveTarget(null)}
          targetType={activeTarget.targetType}
          targetId={activeTarget.targetId}
          targetLabel={activeTarget.targetLabel}
          orderIds={activeTarget.orderIds}
          includeRoomStay={activeTarget.includeRoomStay}
          customerName={activeTarget.customerName}
          customerPhone={activeTarget.customerPhone}
        />
      )}
    </div>
  );
};
