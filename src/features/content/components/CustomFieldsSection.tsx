import React, { useState } from 'react';
import { ExternalLink, Plus, Trash2, ChevronDown } from 'lucide-react';
import { CustomFieldDefinition, CustomFieldValue } from '../../../types/customFields';
import { TextField, TextArea, Checkbox } from '../../../components/ui/Input';

interface CustomFieldsSectionProps {
  fields: CustomFieldDefinition[];
  values: Record<string, CustomFieldValue>;
  onChange: (fieldId: string, value: CustomFieldValue) => void;
  errors: Record<string, string>;
}

function isValidHttpUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

interface CustomFieldInputProps {
  field: CustomFieldDefinition;
  value: CustomFieldValue;
  onChange: (fieldId: string, value: CustomFieldValue) => void;
  error?: string;
  requiredOverride?: boolean;
}

export const CustomFieldInput: React.FC<CustomFieldInputProps> = ({
  field,
  value: val,
  onChange,
  error,
  requiredOverride,
}) => {
  const [pendingLink, setPendingLink] = useState('');
  const isRequired = requiredOverride !== undefined ? requiredOverride : Boolean(field.required);
  const labelWithReq = isRequired ? `${field.label} *` : field.label;

  const handleAddLinkItem = () => {
    const raw = pendingLink.trim();
    if (!raw) return;
    const current = Array.isArray(val) ? (val as string[]) : [];
    onChange(field.id, [...current, raw]);
    setPendingLink('');
  };

  const handleUpdateLinkItem = (index: number, nextVal: string) => {
    const current = Array.isArray(val) ? [...(val as string[])] : [];
    current[index] = nextVal;
    onChange(field.id, current);
  };

  const handleRemoveLinkItem = (index: number) => {
    const current = Array.isArray(val) ? (val as string[]) : [];
    onChange(
      field.id,
      current.filter((_, idx) => idx !== index)
    );
  };

  const handleToggleMultiCheckbox = (option: string) => {
    const current = Array.isArray(val) ? (val as string[]) : [];
    if (current.includes(option)) {
      onChange(
        field.id,
        current.filter((item) => item !== option)
      );
    } else {
      onChange(field.id, [...current, option]);
    }
  };

  if (field.type === 'text') {
    return (
      <TextField
        label={labelWithReq}
        placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
        value={typeof val === 'string' ? val : ''}
        onChange={(e) => onChange(field.id, e.target.value)}
        helperText={field.helperText}
        error={error}
      />
    );
  }

  if (field.type === 'textarea') {
    return (
      <TextArea
        label={labelWithReq}
        placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
        value={typeof val === 'string' ? val : ''}
        onChange={(e) => onChange(field.id, e.target.value)}
        helperText={field.helperText}
        error={error}
        rows={3}
      />
    );
  }

  if (field.type === 'number') {
    return (
      <TextField
        type="number"
        label={labelWithReq}
        placeholder={field.placeholder || '0'}
        value={val !== undefined && val !== null ? String(val) : ''}
        onChange={(e) => onChange(field.id, e.target.value)}
        helperText={field.helperText}
        error={error}
      />
    );
  }

  if (field.type === 'date') {
    return (
      <TextField
        type="date"
        label={labelWithReq}
        value={typeof val === 'string' ? val : ''}
        onChange={(e) => onChange(field.id, e.target.value)}
        helperText={field.helperText}
        error={error}
      />
    );
  }

  if (field.type === 'link') {
    const strVal = typeof val === 'string' ? val : '';
    const validExternal = strVal.trim() !== '' && isValidHttpUrl(strVal);

    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
            {labelWithReq}
          </label>
          {validExternal && (
            <a
              href={strVal.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline"
            >
              <span>Open link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <input
          type="url"
          value={strVal}
          onChange={(e) => onChange(field.id, e.target.value)}
          placeholder={field.placeholder || 'https://...'}
          className={`w-full bg-white dark:bg-[#141E19] border rounded-lg px-3.5 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none transition-colors ${
            error
              ? 'border-[#C62828] dark:border-[#F87171]'
              : 'border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8]'
          }`}
        />
        {(error || field.helperText) && (
          <span
            className={`text-xs ${
              error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
            }`}
          >
            {error || field.helperText}
          </span>
        )}
      </div>
    );
  }

  if (field.type === 'links') {
    const list = Array.isArray(val) ? (val as string[]) : [];

    return (
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
          {labelWithReq}
        </label>

        {list.length > 0 && (
          <div className="flex flex-col gap-2">
            {list.map((linkItem, idx) => {
              const canOpen = linkItem.trim() !== '' && isValidHttpUrl(linkItem);
              return (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="url"
                    value={linkItem}
                    onChange={(e) => handleUpdateLinkItem(idx, e.target.value)}
                    placeholder="https://..."
                    className="flex-1 bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                  />
                  {canOpen && (
                    <a
                      href={linkItem.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] bg-white dark:bg-[#141E19] text-[#19422D] dark:text-[#6EE7A8] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24]"
                      title="Open link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveLinkItem(idx)}
                    className="p-2 rounded-lg text-[#5A665E] hover:text-[#C62828] hover:bg-[#FDECEA] dark:text-[#98A89E] dark:hover:text-[#F87171] dark:hover:bg-[#451618] cursor-pointer"
                    title="Remove link"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="url"
            value={pendingLink}
            onChange={(e) => setPendingLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddLinkItem();
              }
            }}
            placeholder={field.placeholder || 'https://... (press Add)'}
            className="flex-1 bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
          />
          <button
            type="button"
            onClick={handleAddLinkItem}
            disabled={!pendingLink.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#E9F1E5] text-[#19422D] border border-[#CFE0C8] hover:bg-[#DCE9D6] dark:bg-[#1D3E2C] dark:text-[#C7F5DA] dark:border-[#2C5A41] disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {(error || field.helperText) && (
          <span
            className={`text-xs ${
              error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
            }`}
          >
            {error || field.helperText}
          </span>
        )}
      </div>
    );
  }

  if (field.type === 'select') {
    const strVal = typeof val === 'string' ? val : '';
    const opts = field.options || [];

    return (
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
          {labelWithReq}
        </label>
        <div className="relative">
          <select
            value={strVal}
            onChange={(e) => onChange(field.id, e.target.value)}
            className={`w-full appearance-none bg-white dark:bg-[#141E19] border rounded-lg px-3.5 pr-9 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] focus:outline-none cursor-pointer ${
              error
                ? 'border-[#C62828] dark:border-[#F87171]'
                : 'border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8]'
            }`}
          >
            <option value="">Select an option...</option>
            {opts.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        {(error || field.helperText) && (
          <span
            className={`text-xs ${
              error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
            }`}
          >
            {error || field.helperText}
          </span>
        )}
      </div>
    );
  }

  if (field.type === 'radio') {
    const strVal = typeof val === 'string' ? val : '';
    const opts = field.options || [];

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
            {labelWithReq}
          </label>
          {strVal && !isRequired && (
            <button
              type="button"
              onClick={() => onChange(field.id, '')}
              className="text-[11px] text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {opts.map((opt) => {
            const checked = strVal === opt;
            return (
              <label
                key={opt}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                  checked
                    ? 'bg-[#E9F1E5] dark:bg-[#1D3E2C] border-[#19422D] dark:border-[#6EE7A8] text-[#19422D] dark:text-[#C7F5DA] font-medium'
                    : 'bg-white dark:bg-[#141E19] border-[#E4E6DE] dark:border-[#28362D] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F6F7F2] dark:hover:bg-[#1B2821]'
                }`}
              >
                <input
                  type="radio"
                  name={`custom-radio-${field.id}`}
                  value={opt}
                  checked={checked}
                  onChange={() => onChange(field.id, opt)}
                  className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8] cursor-pointer"
                />
                <span className="truncate">{opt}</span>
              </label>
            );
          })}
        </div>

        {(error || field.helperText) && (
          <span
            className={`text-xs ${
              error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
            }`}
          >
            {error || field.helperText}
          </span>
        )}
      </div>
    );
  }

  if (field.type === 'checkbox') {
    const boolVal = Boolean(val);
    return (
      <div className="flex flex-col gap-1 p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19]">
        <Checkbox
          id={`custom-check-${field.id}`}
          checked={boolVal}
          onChange={(checked) => onChange(field.id, checked)}
          label={
            <span className="text-sm font-medium text-[#142018] dark:text-[#ECF2EE]">
              {labelWithReq}
            </span>
          }
        />
        {field.helperText && (
          <span className="text-xs text-[#5A665E] dark:text-[#98A89E] pl-7">
            {field.helperText}
          </span>
        )}
        {error && (
          <span className="text-xs text-[#C62828] dark:text-[#F87171] pl-7">
            {error}
          </span>
        )}
      </div>
    );
  }

  if (field.type === 'checkboxes') {
    const selected = Array.isArray(val) ? (val as string[]) : [];
    const opts = field.options || [];

    return (
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
          {labelWithReq}
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {opts.map((opt) => {
            const isChecked = selected.includes(opt);
            return (
              <div
                key={opt}
                className={`px-3.5 py-2.5 rounded-lg border transition-colors ${
                  isChecked
                    ? 'bg-[#E9F1E5] dark:bg-[#1D3E2C] border-[#19422D] dark:border-[#6EE7A8]'
                    : 'bg-white dark:bg-[#141E19] border-[#E4E6DE] dark:border-[#28362D]'
                }`}
              >
                <Checkbox
                  id={`custom-multi-${field.id}-${opt}`}
                  checked={isChecked}
                  onChange={() => handleToggleMultiCheckbox(opt)}
                  label={<span className="text-sm">{opt}</span>}
                />
              </div>
            );
          })}
        </div>

        {(error || field.helperText) && (
          <span
            className={`text-xs ${
              error ? 'text-[#C62828] dark:text-[#F87171]' : 'text-[#5A665E] dark:text-[#98A89E]'
            }`}
          >
            {error || field.helperText}
          </span>
        )}
      </div>
    );
  }

  return null;
};

export const CustomFieldsSection: React.FC<CustomFieldsSectionProps> = ({
  fields,
  values,
  onChange,
  errors,
}) => {
  if (fields.length === 0) return null;

  return (
    <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 md:p-6 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
          Custom Fields
        </h2>
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">
          {fields.length} {fields.length === 1 ? 'field' : 'fields'}
        </span>
      </div>

      <div className="flex flex-col gap-4">
        {fields.map((field) => (
          <CustomFieldInput
            key={field.id}
            field={field}
            value={values[field.id]}
            onChange={onChange}
            error={errors[`custom_${field.id}`]}
          />
        ))}
      </div>
    </section>
  );
};
