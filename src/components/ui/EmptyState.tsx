import React from 'react';
import { Button } from './Buttons';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  hideActionOnMobile?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  hideActionOnMobile = false,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 sm:p-12 rounded-xl bg-white dark:bg-[#17221C] border border-[#E4E6DE] dark:border-[#28362D] max-w-lg mx-auto my-6">
      <div className="w-12 h-12 rounded-xl bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[#142018] dark:text-[#ECF2EE]">{title}</h3>
      <p className="text-sm text-[#5A665E] dark:text-[#98A89E] max-w-sm mt-1.5 mb-6 leading-relaxed">
        {description}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {secondaryActionLabel && onSecondaryAction && (
          <Button variant="outlined" size="md" onClick={onSecondaryAction}>
            {secondaryActionLabel}
          </Button>
        )}
        {actionLabel && onAction && (
          <Button
            variant="filled"
            size="md"
            onClick={onAction}
            className={hideActionOnMobile ? 'hidden md:inline-flex' : ''}
          >
            {actionLabel}
          </Button>
        )}
      </div>
    </div>
  );
};
