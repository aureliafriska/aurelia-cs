import React, { useState, useEffect } from 'react';
import { Smartphone, Download, Share, PlusSquare, MoreVertical, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { isCapacitorNative } from '../../lib/notifications';
import { Button } from '../ui/Buttons';

export const PWAInstallCard: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showGuideModal) {
        setShowGuideModal(false);
      }
    };
    if (showGuideModal) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showGuideModal]);

  // Automatically suppress when already running as an installed PWA or native Capacitor app
  if (isInstalled || isCapacitorNative()) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      setIsInstalling(true);
      try {
        const accepted = await install();
        if (!accepted) {
          // User dismissed or prompt was unavailable; keep button ready
        }
      } finally {
        setIsInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  };

  return (
    <>
      <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
              Home Screen Shortcut
            </h2>
            <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-1">
              Add this app to your mobile home screen for instant, full-screen access.
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D]">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
              Add to Home Screen
            </span>
            <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
              {isInstallable
                ? 'Ready for one-tap installation on your device'
                : isIOS
                ? 'Install via Safari Share menu on iPhone or iPad'
                : 'Quickly pin Scheduler to your mobile home screen'}
            </span>
          </div>

          <Button
            type="button"
            variant="filled"
            size="sm"
            icon={isInstallable ? <Download className="w-3.5 h-3.5" /> : <PlusSquare className="w-3.5 h-3.5" />}
            onClick={handleInstallClick}
            loading={isInstalling}
            className="self-start sm:self-center shrink-0"
          >
            Add to Home
          </Button>
        </div>
      </section>

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] animate-in fade-in duration-150">
          <div
            className="w-full max-w-sm bg-white dark:bg-[#17221C] rounded-2xl p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xl flex flex-col gap-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
                  <PlusSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="pwa-guide-title"
                    className="text-base font-semibold text-[#142018] dark:text-[#ECF2EE]"
                  >
                    Add to Home Screen
                  </h3>
                  <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                    {isIOS ? 'iPhone & iPad (Safari)' : 'Mobile Browser Shortcut'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] p-1 rounded-lg cursor-pointer"
                aria-label="Close instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="flex flex-col gap-3 text-xs text-[#142018] dark:text-[#ECF2EE] bg-[#F6F7F2] dark:bg-[#141E19] p-4 rounded-xl border border-[#E4E6DE] dark:border-[#28362D]">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Tap the <strong className="inline-flex items-center gap-1"><Share className="w-3.5 h-3.5 inline" /> Share</strong> button in your Safari toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Tap <strong>Add</strong> in the top-right corner to place the shortcut on your home screen.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="flex flex-col gap-3 text-xs text-[#142018] dark:text-[#ECF2EE] bg-[#F6F7F2] dark:bg-[#141E19] p-4 rounded-xl border border-[#E4E6DE] dark:border-[#28362D]">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Open your mobile browser menu (<MoreVertical className="w-3.5 h-3.5 inline" /> in Chrome/Android or <Share className="w-3.5 h-3.5 inline" /> in Safari).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Select <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Confirm <strong>Install</strong> / <strong>Add</strong> to create the shortcut on your home screen.
                  </span>
                </li>
              </ol>
            )}

            <Button variant="filled" size="sm" onClick={() => setShowGuideModal(false)}>
              Got it
            </Button>
          </div>
        </div>
      )}
    </>
  );
};
