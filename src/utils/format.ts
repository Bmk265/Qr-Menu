export function formatINR(amount: number): string {
  const rounded = Math.round((Number.isFinite(amount) ? amount : 0) * 100) / 100;
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatTimeShort(ts: number): string {
  return new Date(ts).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateShort(isoOrTs: string | number): string {
  const d = new Date(isoOrTs);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatDateInput(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function elapsedMinutes(ts: number, nowTs: number = Date.now()): number {
  return Math.max(0, Math.floor((nowTs - ts) / 60000));
}

export function elapsedClock(ts: number, nowTs: number = Date.now()): string {
  const totalSec = Math.max(0, Math.floor((nowTs - ts) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(checkIn);
  const b = new Date(checkOut);
  const diff = Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export function generateInvoiceNumber(prefix: string, seq: number, ts: number = Date.now()): string {
  const d = new Date(ts);
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const padded = String(seq).padStart(4, '0');
  return `${prefix}${yy}${mm}${dd}${padded}`;
}

export function buildUpiLink(upiId: string, payeeName: string, amount: number, note: string): string {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildWhatsAppReviewLink(phone: string, guestName: string, businessName: string, reviewUrl: string): string {
  const digits = phone.replace(/\D/g, '');
  const fullPhone = digits.length === 10 ? `91${digits}` : digits;
  const msg = `Namaste ${guestName || 'Guest'}! Thank you for dining/staying at ${businessName}. We hope you loved your experience. Could you spare 20 seconds to share a Google review? ${reviewUrl}`;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
}

export function uid(prefix: string = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
