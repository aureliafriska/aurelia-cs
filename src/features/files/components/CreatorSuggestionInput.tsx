import React, { useState, useRef, useEffect } from 'react';
import { ExternalLink, User, Sparkles, Check, ChevronDown } from 'lucide-react';

interface CreatorSuggestionInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  label?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  placeholder?: string;
}

export function extractCreatorLabel(url: string): string {
  try {
    const trimmed = url.trim();
    if (!trimmed) return '';
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const pathname = parsed.pathname.replace(/\/$/, '');

    const match = pathname.match(/@([a-zA-Z0-9._-]+)/);
    if (match) {
      return `@${match[1]}`;
    }

    const segments = pathname.split('/').filter(Boolean);
    if (segments.length > 0) {
      const last = segments[segments.length - 1];
      if (last.length > 1 && !['watch', 'video', 'p', 'reel'].includes(last)) {
        return `@${last}`;
      }
    }

    return parsed.hostname.replace('www.', '');
  } catch {
    return url;
  }
}

export const CreatorSuggestionInput: React.FC<CreatorSuggestionInputProps> = ({
  value,
  onChange,
  suggestions,
  label = 'Creator Link',
  required = false,
  helperText,
  error,
  placeholder = 'https://tiktok.com/@creator or https://youtube.com/@creator',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const query = value.toLowerCase().trim();
  const filteredSuggestions = suggestions.filter((s) => {
    if (!query) return true;
    return s.toLowerCase().includes(query) || extractCreatorLabel(s).toLowerCase().includes(query);
  });

  const isValidUrl = (url: string) => {
    try {
      new URL(url);
      return url.startsWith('http://') || url.startsWith('https://');
    } catch {
      return false;
    }
  };

  const handleSelect = (suggestedUrl: string) => {
    onChange(suggestedUrl);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA] flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
          <span>
            {label}
            {required ? ' *' : ''}
          </span>
          {suggestions.length > 0 && (
            <span className="text-[11px] font-medium px-1.5 py-0.2 rounded-md bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#C7F5DA]">
              {suggestions.length} suggested
            </span>
          )}
        </label>
        {isValidUrl(value) && (
          <a
            href={value}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline"
            title="Open link in new tab"
          >
            <span>Visit Profile</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      <div className="relative">
        <input
          type="url"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          className={`w-full px-3.5 py-2.5 pr-9 rounded-lg bg-white dark:bg-[#141E19] border text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none transition-colors ${
            error
              ? 'border-[#C62828] dark:border-[#F87171] focus:border-[#C62828]'
              : 'border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8] focus:ring-2 focus:ring-[#19422D]/10 dark:focus:ring-[#6EE7A8]/15'
          }`}
        />

        {suggestions.length > 0 && (
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] rounded-md transition-colors cursor-pointer"
            title="Show creator suggestions"
          >
            <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {error && <span className="text-xs text-[#C62828] dark:text-[#F87171]">{error}</span>}
      {!error && helperText && (
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">{helperText}</span>
      )}

      {/* Suggestion Dropdown Popover */}
      {isOpen && filteredSuggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-white dark:bg-[#17221C] border border-[#E4E6DE] dark:border-[#28362D] rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-2 bg-[#F6F7F2] dark:bg-[#141E19] border-b border-[#ECEEE7] dark:border-[#26362C] flex items-center justify-between text-[11px] text-[#5A665E] dark:text-[#98A89E]">
            <span className="flex items-center gap-1.5 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
              Saved Creator Suggestions
            </span>
            <span>{filteredSuggestions.length} found</span>
          </div>
          <div className="p-1 flex flex-col gap-0.5">
            {filteredSuggestions.map((item) => {
              const label = extractCreatorLabel(item);
              const isSelected = value.trim() === item.trim();

              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] font-medium'
                      : 'hover:bg-[#F6F7F2] dark:hover:bg-[#1E2C24] text-[#142018] dark:text-[#ECF2EE]'
                  }`}
                >
                  <div className="flex flex-col min-w-0 pr-2">
                    <span className="font-semibold text-[#19422D] dark:text-[#6EE7A8] truncate">
                      {label}
                    </span>
                    <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] truncate">
                      {item}
                    </span>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
