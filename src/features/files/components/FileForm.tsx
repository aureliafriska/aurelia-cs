import React, { useState } from 'react';
import { ExternalLink, Layers, Trash2, FileText, AlertCircle } from 'lucide-react';
import { FileFormData, CategoryItem } from '../../../types/files';
import { Button } from '../../../components/ui/Buttons';
import { TextField, TextArea } from '../../../components/ui/Input';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { CreatorSuggestionInput } from './CreatorSuggestionInput';
import { CategoryDropdown } from './CategoryDropdown';

interface FileFormProps {
  initialData?: Partial<FileFormData>;
  availableCategories: CategoryItem[];
  creatorSuggestions: string[];
  onSubmit: (data: FileFormData) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
  isEditing?: boolean;
  onCreateCategory: (name: string) => Promise<void>;
  onDeleteCategory: (id: string, name: string) => Promise<void>;
}

export const FileForm: React.FC<FileFormProps> = ({
  initialData,
  availableCategories,
  creatorSuggestions,
  onSubmit,
  onCancel,
  onDelete,
  isEditing = false,
  onCreateCategory,
  onDeleteCategory,
}) => {
  const [title, setTitle] = useState(initialData?.title || '');
  const [alightMotionLink, setAlightMotionLink] = useState(initialData?.alightMotionLink || '');
  const [creatorLink, setCreatorLink] = useState(initialData?.creatorLink || '');
  const [category, setCategory] = useState<string | undefined>(
    initialData?.category || (initialData?.categories && initialData.categories[0]) || undefined
  );
  const [notes, setNotes] = useState(initialData?.notes || '');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const isValidUrl = (url: string) => {
    try {
      new URL(url);
      return url.startsWith('http://') || url.startsWith('https://');
    } catch {
      return false;
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!title.trim()) {
      errs.title = 'Title is required';
    } else if (title.trim().length > 300) {
      errs.title = 'Title cannot exceed 300 characters';
    }

    if (alightMotionLink.trim() && !isValidUrl(alightMotionLink.trim())) {
      errs.alightMotionLink = 'Please enter a valid URL starting with http:// or https://';
    }

    if (creatorLink.trim() && !isValidUrl(creatorLink.trim())) {
      errs.creatorLink = 'Please enter a valid URL starting with http:// or https://';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        alightMotionLink: alightMotionLink.trim() || undefined,
        creatorLink: creatorLink.trim() || undefined,
        category: category || undefined,
        categories: category ? [category] : [],
        notes: notes.trim() || undefined,
      });
    } catch (err: any) {
      console.error('Error saving file reference:', err);
      setErrors((prev) => ({
        ...prev,
        general: err?.message || 'Failed to save file reference.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await onDelete();
      setShowDeleteDialog(false);
    } catch (err) {
      console.error('Error deleting file reference:', err);
      setIsDeleting(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 max-w-2xl mx-auto w-full">
        {errors.general && (
          <div className="p-3.5 rounded-xl bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errors.general}</span>
          </div>
        )}

        {/* Main Form Card */}
        <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
            {isEditing ? 'Edit Reference Details' : 'New Reference Record'}
          </h2>

          <TextField
            label="Title *"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            placeholder="e.g. Smooth Zoom Shake Preset, Cinematic Color LUT..."
            maxLength={300}
            error={errors.title}
          />

          {/* Alight Motion Link */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
                <span>Alight Motion Link</span>
              </label>
              {isValidUrl(alightMotionLink) && (
                <a
                  href={alightMotionLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline"
                  title="Open link in new tab"
                >
                  <span>Open Project</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <input
              type="url"
              value={alightMotionLink}
              onChange={(e) => {
                setAlightMotionLink(e.target.value);
                if (errors.alightMotionLink) setErrors((prev) => ({ ...prev, alightMotionLink: '' }));
              }}
              placeholder="https://alight.link/... or project URL"
              className={`w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141E19] border text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none transition-colors ${
                errors.alightMotionLink
                  ? 'border-[#C62828] dark:border-[#F87171]'
                  : 'border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8] focus:ring-2 focus:ring-[#19422D]/10 dark:focus:ring-[#6EE7A8]/15'
              }`}
            />
            {errors.alightMotionLink && (
              <span className="text-xs text-[#C62828] dark:text-[#F87171]">
                {errors.alightMotionLink}
              </span>
            )}
          </div>

          <CreatorSuggestionInput
            value={creatorLink}
            onChange={(val) => {
              setCreatorLink(val);
              if (errors.creatorLink) setErrors((prev) => ({ ...prev, creatorLink: '' }));
            }}
            suggestions={creatorSuggestions}
            error={errors.creatorLink}
          />

          <CategoryDropdown
            value={category}
            onChange={setCategory}
            availableCategories={availableCategories}
            onCreateCategory={onCreateCategory}
            onDeleteCategory={onDeleteCategory}
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
              <span>Notes</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Source context, inspiration notes, production observations, or instructions..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] focus:border-[#19422D] dark:focus:border-[#6EE7A8] focus:ring-2 focus:ring-[#19422D]/10 dark:focus:ring-[#6EE7A8]/15 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none transition-colors resize-y"
            />
          </div>
        </div>

        {/* Form Action Buttons (Cancel without arrow, Save without icon) */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            {isEditing && onDelete && (
              <Button
                type="button"
                variant="danger"
                size="md"
                disabled={isDeleting || isSubmitting}
                onClick={() => setShowDeleteDialog(true)}
                icon={<Trash2 className="w-4 h-4" />}
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outlined"
              size="md"
              disabled={isSubmitting || isDeleting}
              onClick={onCancel}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="filled"
              size="md"
              disabled={isSubmitting || isDeleting}
            >
              {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Reference'}
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        title="Delete Reference?"
        description={`Are you sure you want to delete "${title || 'this reference'}"? This action cannot be undone.`}
        confirmLabel="Delete Reference"
        isDestructive
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
};
