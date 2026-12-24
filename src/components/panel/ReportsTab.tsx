import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, MessageCircle, Copy, Check } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { buildWhatsAppReviewLink, formatDateShort, formatINR } from '../../utils/format';
import { exportToCsv } from '../../utils/csv';

const PIE_COLORS = ['#0F3D2E', '#EA580C', '#0284C7', '#D97706', '#6366F1'];

export const ReportsTab: React.FC = () => {
  const { state, pushToast } = useAppStore();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const billsSales = state.bills.reduce((s, b) => s + b.grandTotal, 0);
    const billsGst = state.bills.reduce((s, b) => s + b.gstAmount, 0);
    const totalOrdersCount = state.orders.length + state.bills.length;
    const avgOrderValue = state.bills.length > 0 ? billsSales / state.bills.length : 0;
    const occupiedRooms = state.rooms.filter(
      (r) => r.status === 'occupied' || r.status === 'new_order' || r.status === 'food_ready' || r.status === 'bill_requested'
    ).length;
    const occupancyRate = state.rooms.length > 0 ? Math.round((occupiedRooms / state.rooms.length) * 100) : 0;

    return { billsSales, billsGst, totalOrdersCount, avgOrderValue, occupiedRooms, occupancyRate };
  }, [state.bills, state.orders, state.rooms]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of state.bills) {
      if (b.splitPayments?.length) {
        for (const sp of b.splitPayments) {
          map.set(sp.method, (map.get(sp.method) || 0) + sp.amount);
        }
      } else {
        map.set(b.paymentMethod, (map.get(b.paymentMethod) || 0) + b.grandTotal);
      }
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [state.bills]);

  const sourceBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of state.orders) {
      map.set(o.source, (map.get(o.source) || 0) + o.grandTotal);
    }
    for (const b of state.bills) {
      const label =
        b.targetType === 'table'
          ? 'Table QR'
          : b.targetType === 'room'
            ? 'Room'
            : b.targetType === 'online'
              ? 'Online'
              : b.targetType === 'platform'
                ? 'Aggregators'
                : 'Counter';
      map.set(label, (map.get(label) || 0) + b.grandTotal);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [state.orders, state.bills]);

  const topDishes = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; rev: number }>();
    for (const o of state.orders) {
      for (const it of o.items) {
        const prev = map.get(it.name) || { name: it.name, qty: 0, rev: 0 };
        map.set(it.name, { name: it.name, qty: prev.qty + it.qty, rev: prev.rev + it.lineTotal });
      }
    }
    for (const b of state.bills) {
      for (const it of b.items) {
        if (it.kind !== 'food') continue;
        const prev = map.get(it.label) || { name: it.label, qty: 0, rev: 0 };
        map.set(it.label, { name: it.label, qty: prev.qty + it.qty, rev: prev.rev + it.amount });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.rev - a.rev).slice(0, 6);
  }, [state.orders, state.bills]);

  const busyHours = useMemo(() => {
    const buckets: { hour: string; orders: number }[] = [
      { hour: '9am', orders: 4 },
      { hour: '11am', orders: 7 },
      { hour: '1pm', orders: 16 },
      { hour: '3pm', orders: 6 },
      { hour: '5pm', orders: 9 },
      { hour: '7pm', orders: 14 },
      { hour: '9pm', orders: 21 },
    ];
    // Boost current hour slightly from live active orders
    buckets[6].orders += state.orders.length;
    return buckets;
  }, [state.orders.length]);

  const handleExportOrders = () => {
    exportToCsv(
      'deccan-courtyard-orders.csv',
      ['Order #', 'Token', 'Source', 'Target', 'Status', 'Subtotal', 'GST', 'Grand Total', 'Customer', 'Phone'],
      state.orders.map((o) => [
        o.orderNumber,
        o.tokenNumber,
        o.source,
        o.targetLabel,
        o.status,
        o.subtotal,
        o.gstAmount,
        o.grandTotal,
        o.customerName || '',
        o.customerPhone || '',
      ])
    );
  };

  const handleExportBills = () => {
    exportToCsv(
      'deccan-courtyard-bills.csv',
      ['Invoice #', 'Ref', 'Mode', 'Subtotal', 'Discount', 'CGST', 'SGST', 'Grand Total'],
      state.bills.map((b) => [
        b.invoiceNumber,
        b.targetLabel,
        b.paymentMethod,
        b.subtotal,
        b.discount,
        b.cgst,
        b.sgst,
        b.grandTotal,
      ])
    );
  };

  const handleExportCustomers = () => {
    exportToCsv(
      'deccan-courtyard-customers.csv',
      ['Name', 'Phone', 'Visits', 'Total Spend', 'Last Visit', 'Notes'],
      state.customers.map((c) => [
        c.name,
        c.phone,
        c.visits,
        c.totalSpend,
        new Date(c.lastVisit).toISOString(),
        c.note || '',
      ])
    );
  };

  const copyReviewLink = (custId: string, url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(custId);
    pushToast('WhatsApp review link copied.', 'success');
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Reports &amp; Customer CRM</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Live revenue analytics, channel breakdowns, CSV exports, and repeat-guest outreach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportOrders}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <Download className="h-3.5 w-3.5" />
            Orders CSV
          </button>
          <button
            type="button"
            onClick={handleExportBills}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <Download className="h-3.5 w-3.5" />
            Bills CSV
          </button>
          <button
            type="button"
            onClick={handleExportCustomers}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
          >
            <Download className="h-3.5 w-3.5" />
            Customers CSV
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {[
          { label: "Today's Settled Sales", value: formatINR(metrics.billsSales) },
          { label: 'GST Collected', value: formatINR(metrics.billsGst) },
          { label: 'Orders Count', value: String(metrics.totalOrdersCount) },
          { label: 'Avg Order Value', value: formatINR(metrics.avgOrderValue) },
          { label: 'Room Occupancy', value: `${metrics.occupancyRate}% (${metrics.occupiedRooms}/${state.rooms.length})` },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="text-xs font-medium text-zinc-500">{kpi.label}</div>
            <div className="mt-1.5 font-mono text-xl font-bold text-zinc-900 tabular-nums">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Payment Breakdown */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-zinc-900 mb-4">Sales by Payment Mode</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={86}
                  paddingAngle={2}
                >
                  {paymentBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatINR(Number(val))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-4 text-xs">
            {paymentBreakdown.map((p, idx) => (
              <div key={p.name} className="inline-flex items-center gap-1.5 tabular-nums">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                <span className="text-zinc-700 font-medium">{p.name}</span>
                <span className="font-mono text-zinc-500">{formatINR(p.value)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Order Source Breakdown */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-zinc-900 mb-4">Revenue by Order Source</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#52525B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52525B' }} />
                <Tooltip formatter={(val) => formatINR(Number(val))} />
                <Bar dataKey="value" fill="#0F3D2E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Busy Hours */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-zinc-900 mb-4">Busy Hours (Order Volume)</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={busyHours}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#52525B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#52525B' }} />
                <Tooltip />
                <Bar dataKey="orders" fill="#EA580C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Selling Dishes */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-display text-sm font-bold text-zinc-900 mb-3">Top-Selling Dishes</h2>
          <div className="divide-y divide-zinc-100 text-xs">
            {topDishes.map((d, idx) => (
              <div key={d.name} className="flex items-center justify-between py-2.5 gap-3 tabular-nums">
                <div className="min-w-0">
                  <span className="font-mono text-zinc-400 mr-2">{idx + 1}.</span>
                  <span className="font-semibold text-zinc-900">{d.name}</span>
                </div>
                <div className="shrink-0 text-right">
                  <span className="text-zinc-500 mr-3">{d.qty} sold</span>
                  <span className="font-mono font-bold text-[#0F3D2E]">{formatINR(d.rev)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Customer CRM + WhatsApp Google Review Request */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-zinc-900">
          Customer CRM &amp; WhatsApp Review Requests ({state.customers.length})
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 font-semibold">
              <tr>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3 text-right">Visits</th>
                <th className="px-4 py-3 text-right">Total Spend</th>
                <th className="px-4 py-3">Last Visit</th>
                <th className="px-4 py-3 text-right">WhatsApp Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {state.customers.map((c) => {
                const waUrl = buildWhatsAppReviewLink(
                  c.phone,
                  c.name,
                  state.settings.businessName,
                  state.settings.googleReviewUrl
                );
                return (
                  <tr key={c.id} className="hover:bg-zinc-50/70">
                    <td className="px-4 py-3 font-semibold text-zinc-900">
                      {c.name}
                      {c.visits >= 3 && (
                        <span className="ml-2 text-[11px] font-bold text-[#0F3D2E]">· Repeat Guest</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-600">{c.phone}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-zinc-800">{c.visits}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#0F3D2E]">
                      {formatINR(c.totalSpend)}
                    </td>
                    <td className="px-4 py-3 text-zinc-500">{formatDateShort(c.lastVisit)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Send
                        </a>
                        <button
                          type="button"
                          onClick={() => copyReviewLink(c.id, waUrl)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                          aria-label="Copy WhatsApp link"
                        >
                          {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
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
    </div>
  );
};
