import React, { useId } from 'react';

interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  prefixIcon?: React.ReactNode;
}

export const TextField: React.FC<TextFieldProps> = ({
  label,
  error,
  helperText,
  prefixIcon,
  className = '',
  id,
  ...props
}) => {
  const autoId = useId();
  const inputId =
    id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}-${autoId}` : `input-${autoId}`);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA] flex items-center justify-between"
        >
          <span>{label}</span>
        </label>
      )}
      <div className="relative flex items-center">
        {prefixIcon && (
          <div className="absolute left-3 text-[#5A665E] dark:text-[#98A89E] pointer-events-none flex items-center">
            {prefixIcon}
          </div>
        )}
        <input
          id={inputId}
          className={`w-full bg-white dark:bg-[#141E19] border rounded-lg px-3.5 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none transition-colors ${
            prefixIcon ? 'pl-9' : ''
          } ${
            error
              ? 'border-[#C62828] dark:border-[#F87171] text-[#C62828] dark:text-[#F87171] focus:border-[#C62828]'
              : 'border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8] focus:ring-2 focus:ring-[#19422D]/10 dark:focus:ring-[#6EE7A8]/15'
          } ${className}`}
          {...props}
        />
      </div>
      {(error || helperText) && (
        <span
          className={`text-xs ${
            error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
          }`}
        >
          {error || helperText}
        </span>
      )}
    </div>
  );
};

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const TextArea: React.FC<TextAreaProps> = ({
  label,
  error,
  helperText,
  className = '',
  id,
  rows = 3,
  ...props
}) => {
  const autoId = useId();
  const inputId =
    id ||
    (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}-${autoId}` : `textarea-${autoId}`);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]"
        >
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        rows={rows}
        className={`w-full bg-white dark:bg-[#141E19] border rounded-lg px-3.5 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none transition-colors resize-y ${
          error
            ? 'border-[#C62828] dark:border-[#F87171] focus:border-[#C62828]'
            : 'border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8] focus:ring-2 focus:ring-[#19422D]/10 dark:focus:ring-[#6EE7A8]/15'
        } ${className}`}
        {...props}
      />
      {(error || helperText) && (
        <span
          className={`text-xs ${
            error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
          }`}
        >
          {error || helperText}
        </span>
      )}
    </div>
  );
};

interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  label?: string;
  options: SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <span className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
          {label}
        </span>
      )}
      <div className="flex items-center bg-[#F1F3EC] dark:bg-[#141E19] p-1 rounded-lg border border-[#E2E5DC] dark:border-[#28362D]">
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                isSelected
                  ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                  : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface CheckboxProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  disabled?: boolean;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  id,
  checked,
  onChange,
  label,
  disabled = false,
}) => {
  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2.5 select-none cursor-pointer group ${
        disabled ? 'opacity-40 cursor-not-allowed' : ''
      }`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <div
        className={`w-4.5 h-4.5 rounded-md flex items-center justify-center border transition-all shrink-0 ${
          checked
            ? 'bg-[#19422D] border-[#19422D] text-white dark:bg-[#2B6E4B] dark:border-[#2B6E4B]'
            : 'border-[#C5CCC0] dark:border-[#3A4D41] group-hover:border-[#19422D] dark:group-hover:border-[#6EE7A8] bg-white dark:bg-[#141E19]'
        }`}
      >
        {checked && (
          <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20">
            <path d="M0 11l2-2 5 5L18 3l2 2L7 18z" />
          </svg>
        )}
      </div>
      <span
        className={`text-sm ${
          checked
            ? 'text-[#738077] dark:text-[#7F9186] line-through'
            : 'text-[#142018] dark:text-[#ECF2EE]'
        }`}
      >
        {label}
      </span>
    </label>
  );
};
