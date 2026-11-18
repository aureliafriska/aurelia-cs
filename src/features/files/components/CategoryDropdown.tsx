import React, { useState, useRef, useEffect } from 'react';
import { Tag, ChevronDown, Plus, Trash2, Check, X } from 'lucide-react';
import { CategoryItem, getCategoryBadgeStyle } from '../../../types/files';

interface CategoryDropdownProps {
  value?: string;
  onChange: (category: string | undefined) => void;
  availableCategories: CategoryItem[];
  onCreateCategory: (name: string) => Promise<void>;
  onDeleteCategory: (id: string, name: string) => Promise<void>;
  label?: string;
  required?: boolean;
  helperText?: string;
  error?: string;
}

export const CategoryDropdown: React.FC<CategoryDropdownProps> = ({
  value,
  onChange,
  availableCategories,
  onCreateCategory,
  onDeleteCategory,
  label = 'Category',
  required = false,
  helperText,
  error,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setConfirmDeleteId(null);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleAddNew = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed || isCreating) return;

    setIsCreating(true);
    try {
      await onCreateCategory(trimmed);
      onChange(trimmed);
      setNewCatName('');
    } catch (err) {
      console.error('Failed to create category:', err);
    } finally {
      setIsCreating(false);
    }
  };

  const handleConfirmDelete = async (e: React.MouseEvent, cat: CategoryItem) => {
    e.stopPropagation();
    if (deletingId) return;

    setDeletingId(cat.id);
    try {
      await onDeleteCategory(cat.id, cat.name);
      if (value === cat.name) {
        onChange(undefined);
      }
      setConfirmDeleteId(null);
    } catch (err) {
      console.error('Failed to delete category:', err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 relative" ref={dropdownRef}>
      {label && (
        <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA] flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
          <span>
            {label}
            {required ? ' *' : ''}
          </span>
        </label>
      )}

      {/* Trigger */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(!isOpen);
          }
        }}
        className={`w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-white dark:bg-[#141E19] border text-sm flex items-center justify-between cursor-pointer transition-colors select-none ${
          error
            ? 'border-[#C62828] dark:border-[#F87171]'
            : isOpen
            ? 'border-[#19422D] dark:border-[#6EE7A8] ring-2 ring-[#19422D]/10 dark:ring-[#6EE7A8]/15'
            : 'border-[#DCE0D5] dark:border-[#2B3B31] hover:border-[#B9C1B0] dark:hover:border-[#3D5245]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {value ? (
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-md border truncate ${getCategoryBadgeStyle(
                value,
                availableCategories.find((c) => c.name === value)?.color
              )}`}
            >
              {value}
            </span>
          ) : (
            <span className="text-sm text-[#8A968E] dark:text-[#6B7C71]">Select category...</span>
          )}
        </div>

        <div className="flex items-center gap-1 text-[#5A665E] dark:text-[#98A89E] shrink-0">
          {value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(undefined);
              }}
              className="p-1 hover:text-[#142018] dark:hover:text-[#ECF2EE] rounded-md hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] transition-colors cursor-pointer"
              title="Clear category"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </div>

      {error && <span className="text-xs text-[#C62828] dark:text-[#F87171]">{error}</span>}
      {!error && helperText && (
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">{helperText}</span>
      )}

      {/* Floating Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] shadow-xl overflow-hidden flex flex-col p-2 animate-in fade-in zoom-in-95 duration-100">
          {/* Add Category Input */}
          <div className="flex items-center gap-1.5 p-1 bg-[#F6F7F2] dark:bg-[#141E19] rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] mb-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddNew();
                }
              }}
              placeholder="Add new category..."
              className="flex-1 bg-transparent px-2.5 py-1 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleAddNew()}
              disabled={!newCatName.trim() || isCreating}
              className="px-2.5 py-1 bg-[#19422D] dark:bg-[#2B6E4B] text-white text-xs font-medium rounded-md hover:bg-[#133523] dark:hover:bg-[#338057] disabled:opacity-40 transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
              title="Add category"
            >
              <Plus className="w-3 h-3" />
              <span>{isCreating ? 'Adding...' : 'Add'}</span>
            </button>
          </div>

          {/* List Options */}
          <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                onChange(undefined);
                setIsOpen(false);
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                !value
                  ? 'bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] font-medium'
                  : 'text-[#5A665E] dark:text-[#98A89E] hover:bg-[#F6F7F2] dark:hover:bg-[#1E2C24] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
              }`}
            >
              <span>No Category (None)</span>
              {!value && <Check className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />}
            </button>

            {availableCategories.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#8A968E] dark:text-[#6B7C71] italic text-center">
                No categories created yet
              </div>
            ) : (
              availableCategories.map((cat) => {
                const isSelected = value === cat.name;
                const isItemDeleting = deletingId === cat.id;
                const isConfirming = confirmDeleteId === cat.id;

                return (
                  <div
                    key={cat.id || cat.name}
                    onClick={() => {
                      if (!isConfirming) {
                        onChange(cat.name);
                        setIsOpen(false);
                      }
                    }}
                    className={`w-full px-3 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] font-medium'
                        : 'text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F6F7F2] dark:hover:bg-[#1E2C24]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-md border truncate ${getCategoryBadgeStyle(
                          cat.name,
                          cat.color
                        )}`}
                      >
                        {cat.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isItemDeleting}
                            onClick={(e) => handleConfirmDelete(e, cat)}
                            className="px-2 py-0.5 rounded bg-[#C62828] text-white text-[11px] font-medium hover:bg-[#A61E1E] cursor-pointer"
                          >
                            {isItemDeleting ? '...' : 'Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 rounded bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#5A665E] dark:text-[#98A89E] text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8] mr-1" />
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(cat.id)}
                            className="p-1 rounded-md text-[#8A968E] hover:text-[#C62828] hover:bg-[#FDECEA] dark:hover:text-[#F87171] dark:hover:bg-[#451618] transition-colors cursor-pointer"
                            title={`Delete "${cat.name}"`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
