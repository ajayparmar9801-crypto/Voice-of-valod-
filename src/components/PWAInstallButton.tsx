import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { Language } from '../types';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: Language;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language }) => {
  const isGu = language === 'gu';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow transition"
        title={isGu ? 'એપ ઇન્સ્ટોલ કરો (PWA)' : 'Install App (PWA)'}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="whitespace-nowrap">{isGu ? 'એપ ઇન્સ્ટોલ' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 text-[11px] font-semibold transition"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">{isGu ? 'iOS ઇન્સ્ટોલ' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-xl bg-slate-900 border border-slate-700 p-5 shadow-2xl space-y-3 text-left">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white font-['Noto_Sans_Gujarati',sans-serif]">
                  {isGu ? 'iPhone / iPad પર ઇન્સ્ટોલ કરો' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-['Noto_Sans_Gujarati',sans-serif]">
                {isGu ? (
                  <>
                    ૧. Safari ટૂલબારમાં <strong>Share</strong> બટન પર ટૅપ કરો.
                    <br />
                    ૨. નીચે સ્ક્રોલ કરી <strong>Add to Home Screen</strong> પસંદ કરો.
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in Safari toolbar.
                    <br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition"
              >
                {isGu ? 'બંધ કરો' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ language: Language }> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const isGu = language === 'gu';

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 border border-amber-400/50 px-3.5 py-2 text-xs font-bold text-white shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="font-['Noto_Sans_Gujarati',sans-serif]">
        {isGu
          ? 'ઓફલાઇન મોડ — કેશ કરેલો ડેટા વપરાઈ રહ્યો છે.'
          : 'Offline Mode — Cached data is being used.'}
      </span>
    </div>
  );
};
