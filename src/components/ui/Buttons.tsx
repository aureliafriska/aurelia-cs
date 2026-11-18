import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'filled',
  size = 'md',
  icon,
  loading = false,
  className = '',
  disabled,
  ...props
}) => {
  const hasDisplayOverride = /(^|\s)(hidden|block|inline-block|flex|inline-flex|grid|inline-grid|inline)(\s|$)/.test(
    className
  );

  const baseStyles = `${
    hasDisplayOverride ? '' : 'inline-flex '
  }items-center justify-center font-medium transition-all duration-150 select-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#19422D] dark:focus-visible:outline-[#6EE7A8] whitespace-nowrap shrink-0`;

  const sizeStyles = {
    sm: 'text-xs px-3 py-1.5 rounded-lg gap-1.5 min-h-[34px]',
    md: 'text-sm px-4 py-2 rounded-lg gap-2 min-h-[40px]',
    lg: 'text-sm px-5 py-2.5 rounded-xl gap-2 min-h-[44px]',
  };

  const variantStyles = {
    filled:
      'bg-[#19422D] text-white hover:bg-[#133523] dark:bg-[#2B6E4B] dark:hover:bg-[#338057] active:scale-[0.98] shadow-xs',
    tonal:
      'bg-[#E9F1E5] text-[#19422D] border border-[#CFE0C8] hover:bg-[#DCE9D6] dark:bg-[#1D3E2C] dark:text-[#C7F5DA] dark:border-[#2C5A41] dark:hover:bg-[#244B36] active:scale-[0.98]',
    outlined:
      'bg-white text-[#142018] border border-[#DCE0D5] hover:bg-[#F3F5EF] dark:bg-[#17221C] dark:text-[#ECF2EE] dark:border-[#2B3B31] dark:hover:bg-[#1E2C24] active:scale-[0.98]',
    text:
      'text-[#19422D] hover:bg-[#E9F1E5]/70 dark:text-[#6EE7A8] dark:hover:bg-[#1E2C24] active:scale-[0.98]',
    danger:
      'bg-[#FDECEA] text-[#9E1C1C] border border-[#F5C6C3] hover:bg-[#FAD9D6] dark:bg-[#451618] dark:text-[#FCA5A5] dark:border-[#6B2326] active:scale-[0.98]',
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        icon
      )}
      {children && <span>{children}</span>}
    </button>
  );
};

export const FloatingActionButton: React.FC<{
  onClick: () => void;
  icon: React.ReactNode;
  label?: string;
  className?: string;
}> = ({ onClick, icon, label, className = '' }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`fixed right-5 bottom-20 md:bottom-8 z-30 flex items-center justify-center gap-2 bg-[#19422D] hover:bg-[#133523] dark:bg-[#2B6E4B] dark:hover:bg-[#338057] text-white px-4 py-3 rounded-xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-150 font-medium text-sm cursor-pointer ${className}`}
      aria-label={label || 'Add'}
    >
      {icon}
      {label && <span>{label}</span>}
    </button>
  );
};
