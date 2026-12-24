import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import { AppSettings, Bill } from '../../store/types';
import { formatDateShort, formatINR, formatTimeShort } from '../../utils/format';

interface ThermalReceiptProps {
  bill: Bill;
  settings: AppSettings;
  defaultWidth?: 58 | 80;
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({ bill, settings, defaultWidth }) => {
  const [width, setWidth] = useState<58 | 80>(defaultWidth || settings.thermalWidth);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Printer width toggle */}
      <div className="flex w-full items-center justify-between gap-2 print-hide">
        <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-1">
          <button
            type="button"
            onClick={() => setWidth(58)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap ${
              width === 58 ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            58mm Thermal
          </button>
          <button
            type="button"
            onClick={() => setWidth(80)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap ${
              width === 80 ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            80mm Thermal
          </button>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F3D2E] px-4 text-xs font-semibold text-white hover:bg-[#14533F] active:scale-[0.98] transition whitespace-nowrap"
        >
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>

      {/* Printable thermal receipt paper */}
      <div
        id="thermal-print-root"
        className={`thermal-${width} font-mono bg-white text-zinc-900 border border-dashed border-zinc-300 rounded-md p-4 shadow-sm transition-all ${
          width === 58 ? 'w-[240px] text-[10px]' : 'w-[320px] text-[11px]'
        }`}
      >
        <div className="text-center border-b border-dashed border-zinc-400 pb-2.5">
          <div className="font-bold text-sm tracking-tight">{settings.businessName.toUpperCase()}</div>
          <div className="text-[10px] text-zinc-600 mt-0.5">{settings.address}</div>
          <div className="text-[10px] text-zinc-600">Ph: {settings.phone}</div>
          <div className="mt-1.5 text-[10px]">GSTIN: {settings.gstin}</div>
          <div className="text-[10px]">FSSAI: {settings.fssai}</div>
          <div className="text-[10px]">SAC Code: {settings.sacCode}</div>
        </div>

        <div className="py-2 border-b border-dashed border-zinc-400 space-y-0.5 tabular-nums">
          <div className="flex justify-between">
            <span>Inv No:</span>
            <span className="font-bold">{bill.invoiceNumber}</span>
          </div>
          <div className="flex justify-between">
            <span>Date:</span>
            <span>
              {formatDateShort(bill.createdAt)} {formatTimeShort(bill.createdAt)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Ref:</span>
            <span>{bill.targetLabel}</span>
          </div>
          {bill.customerName && (
            <div className="flex justify-between">
              <span>Guest:</span>
              <span className="truncate max-w-[160px]">{bill.customerName}</span>
            </div>
          )}
          {bill.customerPhone && (
            <div className="flex justify-between">
              <span>Mobile:</span>
              <span>{bill.customerPhone}</span>
            </div>
          )}
        </div>

        <div className="py-2 border-b border-dashed border-zinc-400">
          <div className="flex justify-between font-bold pb-1 border-b border-dotted border-zinc-300">
            <span className="flex-1">Item</span>
            <span className="w-8 text-center">Qty</span>
            <span className="w-16 text-right">Amt</span>
          </div>
          <div className="mt-1.5 space-y-1.5 tabular-nums">
            {bill.items.map((it, idx) => (
              <div key={idx} className="flex items-start justify-between gap-1">
                <span className="flex-1 leading-tight">{it.label}</span>
                <span className="w-8 text-center">{it.qty}</span>
                <span className="w-16 text-right">{it.amount.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="py-2 border-b border-dashed border-zinc-400 space-y-1 tabular-nums">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatINR(bill.subtotal)}</span>
          </div>
          {bill.discount > 0 && (
            <div className="flex justify-between">
              <span>Discount</span>
              <span>-{formatINR(bill.discount)}</span>
            </div>
          )}
          {bill.deliveryFee > 0 && (
            <div className="flex justify-between">
              <span>Delivery Charge</span>
              <span>{formatINR(bill.deliveryFee)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>CGST ({(settings.gstRate / 2).toFixed(1)}%)</span>
            <span>{formatINR(bill.cgst)}</span>
          </div>
          <div className="flex justify-between">
            <span>SGST ({(settings.gstRate / 2).toFixed(1)}%)</span>
            <span>{formatINR(bill.sgst)}</span>
          </div>
          <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-zinc-800">
            <span>TOTAL</span>
            <span>{formatINR(bill.grandTotal)}</span>
          </div>
        </div>

        <div className="py-2 text-center space-y-1">
          <div className="font-semibold">
            Paid via: {bill.splitPayments?.length ? bill.splitPayments.map((s) => `${s.method} ${formatINR(s.amount)}`).join(' + ') : bill.paymentMethod}
          </div>
          <div className="text-[10px] text-zinc-600">Cashier: {bill.settledBy}</div>
          <div className="pt-2 text-[10px] text-zinc-700 leading-snug">{settings.thankYouMessage}</div>
          <div className="text-[9px] text-zinc-500 pt-1">*** TAX INVOICE ***</div>
        </div>
      </div>
    </div>
  );
};
