import React, { useEffect } from 'react';
import { Button } from './Buttons';
import { AlertTriangle, X } from 'lucide-react';

interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  isDestructive?: boolean;
  loading?: boolean;
}

export const ConfirmDialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  onDismiss,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  isDestructive = false,
  loading = false,
}) => {
  const handleDismiss = onDismiss || onClose;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !loading) {
        handleDismiss();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loading, handleDismiss]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] animate-in fade-in duration-150">
      <div
        className="w-full max-w-md bg-white dark:bg-[#17221C] rounded-2xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xl flex flex-col gap-4"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-desc"
      >
        <div className="flex items-start gap-3.5">
          {isDestructive && (
            <div className="w-10 h-10 rounded-xl bg-[#FDECEA] dark:bg-[#451618] text-[#C62828] dark:text-[#FCA5A5] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 id="dialog-title" className="text-base font-semibold text-[#142018] dark:text-[#ECF2EE]">
              {title}
            </h3>
            <p id="dialog-desc" className="text-sm text-[#5A665E] dark:text-[#98A89E] mt-1 leading-relaxed">
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            disabled={loading}
            className="text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] p-1 rounded-lg cursor-pointer shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
          <Button variant="outlined" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={isDestructive ? 'danger' : 'filled'}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
