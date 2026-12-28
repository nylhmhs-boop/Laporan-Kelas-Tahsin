import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'card' | 'subtle';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  // In header, show direct install button when installable or on iOS; compact icon trigger otherwise
  const buttonStyles =
    variant === 'sidebar'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#C59B27]/20 text-[#F3E9C9] border border-[#C59B27]/40 hover:bg-[#C59B27]/30 transition-colors cursor-pointer'
      : variant === 'card'
      ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#065F46] text-white hover:bg-[#044634] transition-colors cursor-pointer'
      : variant === 'subtle'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#065F46] bg-[#E8F3EE] border border-[#CBE2D8] hover:bg-[#DCECE5] transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#065F46] text-white hover:bg-[#044634] transition-colors cursor-pointer whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className={`${buttonStyles} ${className}`}
        aria-label="Pasang aplikasi di HP"
      >
        {isIOS && !isInstallable ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className={variant === 'header' ? 'hidden sm:inline' : ''}>
          {isInstallable ? 'Pasang Aplikasi' : variant === 'header' ? 'Install HP' : 'Pasang di HP'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C2522]/55 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#E6E1D6] p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E8F3EE] text-[#065F46] flex items-center justify-center shrink-0">
                  {isIOS ? <Share className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                </div>
                <div>
                  <h3 id="pwa-guide-title" className="text-sm font-bold text-[#1C2522]">
                    Pasang di Layar Utama HP
                  </h3>
                  <p className="text-[11px] text-[#72807A]">Kelas Tahsin · Mode Aplikasi</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-[#72807A] hover:text-[#1C2522] cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-[#52605B] leading-relaxed space-y-2 list-decimal list-inside mb-5">
                <li>
                  Pastikan Anda membuka tautan ini lewat browser <strong>Safari</strong>.
                </li>
                <li>
                  Ketuk ikon <strong>Bagikan (Share)</strong> di bagian bawah/atas layar.
                </li>
                <li>
                  Gulir lalu pilih <strong>Tambahkan ke Layar Utama</strong> (Add to Home Screen).
                </li>
                <li>
                  Ketuk <strong>Tambah</strong> — ikon Kelas Tahsin langsung muncul seperti aplikasi asli.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-[#52605B] leading-relaxed space-y-2 list-decimal list-inside mb-5">
                <li>
                  Buka menu browser (<strong>⋮</strong> tiga titik di pojok kanan atas Chrome/Edge).
                </li>
                <li>
                  Pilih <strong>Pasang aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                </li>
                <li>
                  Konfirmasi <strong>Pasang</strong> — aplikasi akan tampil layar penuh tanpa bilah browser.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#065F46] text-white text-xs font-semibold hover:bg-[#044634] transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
