import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface UpiQrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

export const UpiQrCode: React.FC<UpiQrCodeProps> = ({ value, size = 180, label }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: '#0F3D2E', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-xs text-zinc-500"
        style={{ width: size, height: size }}
      >
        Generating QR…
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center">
      <img
        src={dataUrl}
        alt={label || 'UPI Payment QR code'}
        width={size}
        height={size}
        className="rounded-lg border border-zinc-200 bg-white"
      />
      {label && <span className="mt-1.5 text-[11px] font-mono text-zinc-500 max-w-[200px] truncate">{label}</span>}
    </div>
  );
};
