import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Edit2,
  Trash2,
  ExternalLink,
  Layers,
  User,
  Tag,
  Copy,
  Check,
  Calendar,
  FileText,
} from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../../../context/AuthContext';
import {
  getFileItem,
  updateFileItem,
  deleteFileItem,
  subscribeUserCategories,
  createCategory,
  deleteCategory,
  subscribeUserFiles,
  subscribeUserContent,
} from '../../../lib/firestore';
import { FileItem, FileFormData, CategoryItem, getCategoryBadgeStyle } from '../../../types/files';
import { Button } from '../../../components/ui/Buttons';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { FileForm } from '../components/FileForm';
import { extractCreatorLabel } from '../components/CreatorSuggestionInput';

export const FileDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [file, setFile] = useState<FileItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [creatorSuggestions, setCreatorSuggestions] = useState<string[]>([]);
  const [copiedLink, setCopiedLink] = useState<'alight' | 'creator' | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!user || !id) return;

    let isMounted = true;
    setLoading(true);

    getFileItem(user.uid, id)
      .then((item) => {
        if (isMounted) {
          setFile(item);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Error fetching file reference:', err);
        if (isMounted) setLoading(false);
      });

    const unsubCategories = subscribeUserCategories(
      user.uid,
      (cats) => setCategories(cats),
      () => {}
    );

    const knownCreators = new Set<string>();
    const unsubFiles = subscribeUserFiles(
      user.uid,
      (items) => {
        items.forEach((f) => {
          if (f.creatorLink?.trim()) knownCreators.add(f.creatorLink.trim());
        });
        setCreatorSuggestions(Array.from(knownCreators));
      },
      () => {}
    );

    const unsubContent = subscribeUserContent(
      user.uid,
      (items) => {
        items.forEach((c) => {
          if (c.creatorLink?.trim()) knownCreators.add(c.creatorLink.trim());
        });
        setCreatorSuggestions(Array.from(knownCreators));
      },
      () => {}
    );

    return () => {
      isMounted = false;
      unsubCategories();
      unsubFiles();
      unsubContent();
    };
  }, [user, id]);

  const handleUpdate = async (data: FileFormData) => {
    if (!user || !id) return;
    await updateFileItem(user.uid, id, data);
    setFile((prev) => (prev ? { ...prev, ...data, updatedAt: new Date().toISOString() } : null));
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (!user || !id) return;
    setIsDeleting(true);
    try {
      await deleteFileItem(user.uid, id);
      setShowDeleteDialog(false);
      navigate('/files');
    } catch (err) {
      console.error('Error deleting file item:', err);
      setIsDeleting(false);
    }
  };

  const handleCreateCategory = async (name: string) => {
    if (!user) return;
    await createCategory(user.uid, name);
  };

  const handleDeleteCategory = async (catId: string, name: string) => {
    if (!user) return;
    await deleteCategory(user.uid, catId);
    if (file && (file.category === name || (file.categories && file.categories.includes(name)))) {
      await updateFileItem(user.uid, file.id, { category: undefined, categories: [] });
      setFile((prev) => (prev ? { ...prev, category: undefined, categories: [] } : null));
    }
  };

  const copyToClipboard = (text: string, type: 'alight' | 'creator') => {
    navigator.clipboard.writeText(text);
    setCopiedLink(type);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 gap-3 text-center">
        <div className="w-7 h-7 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">
          Loading reference details...
        </span>
      </div>
    );
  }

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center max-w-md mx-auto">
        <h2 className="text-lg font-bold text-[#142018] dark:text-[#ECF2EE] mb-2">
          Reference Not Found
        </h2>
        <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mb-6">
          This reference record may have been deleted or does not exist.
        </p>
        <Button variant="filled" size="md" onClick={() => navigate('/files')}>
          Return to Files
        </Button>
      </div>
    );
  }

  const creatorLabel = file.creatorLink ? extractCreatorLabel(file.creatorLink) : null;
  const currentCategory = file.category || (file.categories && file.categories[0]) || null;

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full">
      {/* Top Back Navigation matching ContentDetailPage */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={() => (isEditing ? setIsEditing(false) : navigate('/files'))}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{isEditing ? 'Discard & View' : 'Back to Files'}</span>
        </button>
      </div>

      {isEditing ? (
        <FileForm
          initialData={file}
          availableCategories={categories}
          creatorSuggestions={creatorSuggestions}
          onSubmit={handleUpdate}
          onCancel={() => setIsEditing(false)}
          onDelete={handleDelete}
          isEditing={true}
          onCreateCategory={handleCreateCategory}
          onDeleteCategory={handleDeleteCategory}
        />
      ) : (
        <div className="flex flex-col gap-6 animate-in fade-in duration-150">
          {/* Header Section */}
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#4F6354] dark:text-[#8FB49B] mb-1.5">
                <span className="w-3 h-[1.5px] bg-[#19422D] dark:bg-[#6EE7A8] inline-block" aria-hidden="true" />
                <span>Reference Record</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#142018] dark:text-[#ECF2EE] tracking-tight break-words">
                {file.title}
              </h1>

              {currentCategory && (
                <div className="flex items-center gap-2 mt-2.5">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-md border ${getCategoryBadgeStyle(
                      currentCategory
                    )}`}
                  >
                    <Tag className="w-3 h-3" />
                    <span>{currentCategory}</span>
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outlined"
                size="md"
                icon={<Edit2 className="w-4 h-4" />}
                onClick={() => setIsEditing(true)}
              >
                Edit
              </Button>
              <Button
                variant="danger"
                size="md"
                icon={<Trash2 className="w-4 h-4" />}
                onClick={() => setShowDeleteDialog(true)}
              >
                Delete
              </Button>
            </div>
          </header>

          {/* Links Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Alight Motion Project Link */}
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
                  <span>Alight Motion Link</span>
                </span>
                {file.alightMotionLink ? (
                  <p className="text-xs text-[#142018] dark:text-[#ECF2EE] break-all bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] font-mono">
                    {file.alightMotionLink}
                  </p>
                ) : (
                  <p className="text-xs text-[#8A968E] dark:text-[#6B7C71] py-2">
                    No Alight Motion link provided
                  </p>
                )}
              </div>

              {file.alightMotionLink && (
                <div className="flex items-center gap-2 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C]">
                  <a
                    href={file.alightMotionLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#19422D] hover:bg-[#133523] dark:bg-[#2B6E4B] dark:hover:bg-[#338057] text-white text-xs font-semibold transition-colors shadow-xs"
                  >
                    <span>Open in Alight Motion</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(file.alightMotionLink!, 'alight')}
                    className="p-2 rounded-lg bg-[#F6F7F2] hover:bg-[#ECEEE6] dark:bg-[#141E19] dark:hover:bg-[#1E2C24] text-[#142018] dark:text-[#ECF2EE] border border-[#DCE0D5] dark:border-[#2B3B31] transition-colors cursor-pointer"
                    title="Copy Link"
                  >
                    {copiedLink === 'alight' ? (
                      <Check className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                    ) : (
                      <Copy className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E]" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Creator Profile Link */}
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
                    <span>Creator Link</span>
                  </span>
                  {creatorLabel && (
                    <span className="text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8]">
                      {creatorLabel}
                    </span>
                  )}
                </div>
                {file.creatorLink ? (
                  <p className="text-xs text-[#142018] dark:text-[#ECF2EE] break-all bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] font-mono">
                    {file.creatorLink}
                  </p>
                ) : (
                  <p className="text-xs text-[#8A968E] dark:text-[#6B7C71] py-2">
                    No Creator link provided
                  </p>
                )}
              </div>

              {file.creatorLink && (
                <div className="flex items-center gap-2 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C]">
                  <a
                    href={file.creatorLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#E9F1E5] hover:bg-[#DCE9D6] dark:bg-[#1D3E2C] dark:hover:bg-[#244B36] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41] text-xs font-semibold transition-colors"
                  >
                    <span>Visit Creator Profile</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(file.creatorLink!, 'creator')}
                    className="p-2 rounded-lg bg-[#F6F7F2] hover:bg-[#ECEEE6] dark:bg-[#141E19] dark:hover:bg-[#1E2C24] text-[#142018] dark:text-[#ECF2EE] border border-[#DCE0D5] dark:border-[#2B3B31] transition-colors cursor-pointer"
                    title="Copy Link"
                  >
                    {copiedLink === 'creator' ? (
                      <Check className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80]" />
                    ) : (
                      <Copy className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E]" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Notes Section */}
          {file.notes && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
                <span>Notes</span>
              </span>
              <p className="text-sm text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed">
                {file.notes}
              </p>
            </div>
          )}

          {/* Timestamps footer */}
          <div className="px-1 py-1 text-xs text-[#5A665E] dark:text-[#98A89E] flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Created: {file.createdAt ? format(new Date(file.createdAt), 'MMM d, yyyy h:mm a') : 'N/A'}</span>
            </span>
            {file.updatedAt && (
              <span>• Updated: {format(new Date(file.updatedAt), 'MMM d, yyyy h:mm a')}</span>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        title="Delete Reference?"
        description={`Are you sure you want to delete "${file.title}"? This action cannot be undone.`}
        confirmLabel="Delete Reference"
        isDestructive
        loading={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
};
