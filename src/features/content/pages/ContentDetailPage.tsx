import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useSettings } from '../../../context/SettingsContext';
import {
  getContentItem,
  updateContentItem,
  deleteContentItem,
  toggleTaskCompletion,
  subscribeUserCustomFields,
  subscribeContentFormSettings,
  subscribeUserCategories,
} from '../../../lib/firestore';
import { scheduleContentReminder, cancelContentReminder, sendTestNotification } from '../../../lib/notifications';
import { ContentItem, ContentFormData } from '../../../types/content';
import { CategoryItem, getCategoryBadgeStyle } from '../../../types/files';
import { CustomFieldDefinition } from '../../../types/customFields';
import {
  ContentFormSettings,
  BuiltInFieldKey,
  TODO_LINKABLE_BUILT_IN_KEYS,
  createDefaultFormSettings,
  getBuiltInFieldMap,
  findMatchingTodoPreset,
} from '../../../types/formSettings';
import { ContentForm } from '../components/ContentForm';
import { MediaPreview } from '../../../components/media/MediaPreview';
import { StatusBadge, PlatformBadge, ChecklistProgress } from '../../../components/ui/Badges';
import { Button } from '../../../components/ui/Buttons';
import { Checkbox } from '../../../components/ui/Input';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { formatDateTime } from '../../../lib/date';
import {
  ChevronLeft,
  Edit3,
  Trash2,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  Bell,
  Tag,
  Plus,
} from 'lucide-react';

export const ContentDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { timezone } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const [item, setItem] = useState<ContentItem | null>(null);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [formSettings, setFormSettings] = useState<ContentFormSettings>(() =>
    createDefaultFormSettings()
  );
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);
  const [quickEditTaskKey, setQuickEditTaskKey] = useState<string | null>(null);
  const [quickEditVal, setQuickEditVal] = useState('');
  const [quickEditError, setQuickEditError] = useState<string | null>(null);
  const [isQuickSaving, setIsQuickSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);
  const leaveAfterSaveRef = useRef(false);

  const returnPath = (location.state as any)?.from || '/content';
  const backButtonLabel = returnPath.includes('calendar')
    ? 'Back to Calendar'
    : 'Back to Content List';

  useEffect(() => {
    if (!user || !id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getContentItem(user.uid, id)
      .then((data) => {
        setItem(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching content item:', err);
        setErrorMsg('Failed to load content details.');
        setLoading(false);
      });

    const unsubFields = subscribeUserCustomFields(
      user.uid,
      (fields) => setCustomFields(fields),
      () => {}
    );

    const unsubFormSettings = subscribeContentFormSettings(
      user.uid,
      (settings) => setFormSettings(settings),
      () => {}
    );

    const unsubCategories = subscribeUserCategories(
      user.uid,
      (cats) => setCategories(cats),
      () => {}
    );

    return () => {
      unsubFields();
      unsubFormSettings();
      unsubCategories();
    };
  }, [user, id]);

  const handleUpdate = async (formData: ContentFormData) => {
    if (!user || !id) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await updateContentItem(user.uid, id, formData);
      const updatedItem: ContentItem = {
        ...(item as ContentItem),
        ...formData,
        id,
        ownerId: user.uid,
        updatedAt: new Date().toISOString(),
      };
      setItem(updatedItem);

      if (updatedItem.status === 'scheduled' && updatedItem.reminderEnabled) {
        const result = await scheduleContentReminder(updatedItem);
        if (result.isPast) {
          setSuccessMsg('Changes saved. Note: The scheduled reminder time for this item has already passed.');
        } else if (result.success) {
          setSuccessMsg(result.message ? `Changes saved. ${result.message}` : 'Changes and publishing reminder updated successfully.');
        } else {
          setSuccessMsg('Changes saved. (Reminder was not scheduled: ' + (result.message || 'permission required') + ')');
        }
      } else {
        await cancelContentReminder(id);
        if (item?.status === 'scheduled' && item?.reminderEnabled) {
          setSuccessMsg('Changes saved. Scheduled reminder has been cancelled.');
        } else {
          setSuccessMsg('Changes saved successfully.');
        }
      }

      setIsEditing(false);
      setHasUnsavedChanges(false);

      if (leaveAfterSaveRef.current) {
        leaveAfterSaveRef.current = false;
        navigate(returnPath);
        return;
      }

      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      leaveAfterSaveRef.current = false;
      console.error('Error updating item:', err);
      setErrorMsg(err.message || 'Failed to save changes. Your inputs are preserved.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTopBackClick = () => {
    if (isEditing) {
      if (hasUnsavedChanges) {
        setShowUnsavedDialog(true);
      } else {
        setIsEditing(false);
        navigate(returnPath);
      }
      return;
    }
    navigate(returnPath);
  };

  const handleDelete = async () => {
    if (!user || !id) return;
    setIsDeleting(true);
    try {
      await deleteContentItem(user.uid, id);
      await cancelContentReminder(id);
      setShowDeleteDialog(false);
      navigate(returnPath, { replace: true });
    } catch (err: any) {
      console.error('Error deleting item:', err);
      setErrorMsg(err.message || 'Failed to delete content item.');
      setIsDeleting(false);
    }
  };

  const handleToggleChecklist = async (taskId: string, currentCompleted: boolean) => {
    if (!user || !item) return;
    try {
      await toggleTaskCompletion(user.uid, item.id, item.checklist, taskId, !currentCompleted);
      setItem((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          checklist: prev.checklist.map((t) =>
            t.id === taskId
              ? { ...t, completed: !currentCompleted, completedAt: !currentCompleted ? new Date().toISOString() : null }
              : t
          ),
        };
      });
    } catch (err) {
      console.error('Error toggling task:', err);
    }
  };

  const isValidQuickUrl = (raw: string) => {
    if (!raw.trim()) return true;
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const handleSaveQuickLinkedField = async (linkKey: string, isRequired: boolean, isUrlType: boolean) => {
    if (!user || !item) return;
    const trimmed = quickEditVal.trim();
    if (isRequired && !trimmed) {
      setQuickEditError('This field is required when checked.');
      return;
    }
    if (isUrlType && trimmed && !isValidQuickUrl(trimmed)) {
      setQuickEditError('Enter a valid URL starting with http:// or https://');
      return;
    }

    setIsQuickSaving(true);
    setQuickEditError(null);
    try {
      const updates: Partial<ContentItem> = {};
      if (linkKey.startsWith('custom:')) {
        const cfId = linkKey.slice('custom:'.length);
        const cf = customFields.find((f) => f.id === cfId);
        const nextCustom = { ...(item.customFieldValues || {}) };
        if (!trimmed) {
          delete nextCustom[cfId];
        } else {
          nextCustom[cfId] =
            cf?.type === 'number' && !isNaN(Number(trimmed)) ? Number(trimmed) : trimmed;
        }
        updates.customFieldValues = nextCustom;
      } else {
        (updates as Record<string, any>)[linkKey] = trimmed;
      }

      await updateContentItem(user.uid, item.id, updates);
      setItem((prev) => (prev ? { ...prev, ...updates, updatedAt: new Date().toISOString() } : prev));
      setQuickEditTaskKey(null);
      setQuickEditVal('');
    } catch (err: any) {
      setQuickEditError(err?.message || 'Failed to save field.');
    } finally {
      setIsQuickSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 gap-3">
        <div className="w-7 h-7 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">Loading content...</span>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 max-w-md mx-auto text-center">
        <h2 className="text-lg font-semibold text-[#142018] dark:text-[#ECF2EE]">Content Not Found</h2>
        <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-2 mb-6">
          This content item might have been deleted or does not belong to your account.
        </p>
        <Button variant="filled" onClick={() => navigate(returnPath)}>
          Back to Content
        </Button>
      </div>
    );
  }

  const fieldMap = getBuiltInFieldMap(formSettings.builtInFields);

  // Track fields attached to To-Do items present on this content item
  const checklistLinkedKeys = new Set<string>();
  const checkedLinkedKeys = new Set<string>();
  for (const task of item.checklist) {
    const matched = findMatchingTodoPreset(task, formSettings.todoPresets);
    if (matched?.linkedFieldKey) {
      const linkKey = matched.linkedFieldKey;
      let isAvailable = false;
      if (linkKey.startsWith('custom:')) {
        const cfId = linkKey.slice('custom:'.length);
        isAvailable = customFields.some((f) => f.id === cfId);
      } else {
        const bf = fieldMap[linkKey as BuiltInFieldKey];
        isAvailable = Boolean(bf && bf.visible && TODO_LINKABLE_BUILT_IN_KEYS.includes(bf.key));
      }
      if (isAvailable) {
        checklistLinkedKeys.add(linkKey);
        if (task.completed) {
          checkedLinkedKeys.add(linkKey);
        }
      }
    }
  }

  const showTiktokInOverview = Boolean(item.tiktokLink && !checklistLinkedKeys.has('tiktokLink'));
  const showYoutubeInOverview = Boolean(item.youtubeLink && !checklistLinkedKeys.has('youtubeLink'));

  const previewTiktok =
    item.tiktokLink && (!checklistLinkedKeys.has('tiktokLink') || checkedLinkedKeys.has('tiktokLink'))
      ? item.tiktokLink
      : undefined;
  const previewYoutube =
    item.youtubeLink && (!checklistLinkedKeys.has('youtubeLink') || checkedLinkedKeys.has('youtubeLink'))
      ? item.youtubeLink
      : undefined;
  const showOverviewMediaPreview = Boolean(
    fieldMap.mediaPreview.visible && (previewTiktok || previewYoutube)
  );

  const showSourceVtInAdditional = Boolean(
    item.sourceVtLink && !checklistLinkedKeys.has('sourceVtLink')
  );
  const showCreatorInAdditional = Boolean(
    item.creatorLink && !checklistLinkedKeys.has('creatorLink')
  );
  const showAlightMotionInAdditional = Boolean(
    item.alightMotionLink && !checklistLinkedKeys.has('alightMotionLink')
  );
  const showOthersInAdditional = Boolean(item.others && !checklistLinkedKeys.has('others'));
  const showNotesInAdditional = Boolean(item.notes && !checklistLinkedKeys.has('notes'));
  const hasAdditionalContent =
    showSourceVtInAdditional ||
    showCreatorInAdditional ||
    showAlightMotionInAdditional ||
    showOthersInAdditional ||
    showNotesInAdditional;

  const populatedCustomFields = customFields.filter((field) => {
    if (checklistLinkedKeys.has(`custom:${field.id}`)) return false;
    const val = item.customFieldValues?.[field.id];
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val) && val.length === 0) return false;
    if (typeof val === 'boolean' && !val) return false;
    return true;
  });

  const renderLinkedFieldInDetail = (
    taskId: string,
    linkKey: string,
    requiredWhenChecked?: boolean
  ) => {
    const taskCompositeKey = `${taskId}:${linkKey}`;
    const isQuickEditing = quickEditTaskKey === taskCompositeKey;

    if (linkKey.startsWith('custom:')) {
      const cfId = linkKey.slice('custom:'.length);
      const field = customFields.find((f) => f.id === cfId);
      if (!field) return null;

      const val = item.customFieldValues?.[field.id];
      const hasVal =
        val !== undefined &&
        val !== null &&
        val !== '' &&
        !(Array.isArray(val) && val.length === 0) &&
        !(typeof val === 'boolean' && !val);

      const supportsInlineInput =
        field.type === 'text' ||
        field.type === 'link' ||
        field.type === 'number' ||
        field.type === 'date';

      return (
        <div className="mt-2.5 ml-7 p-3 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E]">
              {field.label}
              {requiredWhenChecked && !hasVal && (
                <span className="text-[#C62828] dark:text-[#F87171] ml-1">*</span>
              )}
            </span>

            {!isQuickEditing && (
              <button
                type="button"
                onClick={() => {
                  if (supportsInlineInput) {
                    setQuickEditTaskKey(taskCompositeKey);
                    setQuickEditVal(hasVal ? String(val) : '');
                    setQuickEditError(null);
                  } else {
                    setHasUnsavedChanges(false);
                    setIsEditing(true);
                  }
                }}
                className="text-[11px] font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline cursor-pointer shrink-0"
              >
                {hasVal ? 'Edit' : 'Add'}
              </button>
            )}
          </div>

          {isQuickEditing ? (
            <div className="flex flex-col gap-2 pt-0.5">
              <input
                type={
                  field.type === 'link'
                    ? 'url'
                    : field.type === 'number'
                    ? 'number'
                    : field.type === 'date'
                    ? 'date'
                    : 'text'
                }
                value={quickEditVal}
                onChange={(e) => {
                  setQuickEditVal(e.target.value);
                  if (quickEditError) setQuickEditError(null);
                }}
                placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
                autoFocus
                className="w-full bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
              />
              {quickEditError && (
                <span className="text-[11px] text-[#C62828] dark:text-[#F87171]">
                  {quickEditError}
                </span>
              )}
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  onClick={() => {
                    setQuickEditTaskKey(null);
                    setQuickEditError(null);
                  }}
                  disabled={isQuickSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="filled"
                  size="sm"
                  loading={isQuickSaving}
                  onClick={() =>
                    handleSaveQuickLinkedField(
                      linkKey,
                      Boolean(requiredWhenChecked),
                      field.type === 'link'
                    )
                  }
                >
                  Save
                </Button>
              </div>
            </div>
          ) : !hasVal ? (
            <span className="text-xs text-[#8A968E] dark:text-[#6B7C71]">Not added yet</span>
          ) : field.type === 'link' && typeof val === 'string' ? (
            <a
              href={val}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1.5 min-w-0"
            >
              <span className="truncate">{val}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          ) : field.type === 'links' && Array.isArray(val) ? (
            <div className="flex flex-col gap-1">
              {val.map((linkUrl, i) => (
                <a
                  key={i}
                  href={linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1.5 min-w-0"
                >
                  <span className="truncate">{linkUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              ))}
            </div>
          ) : field.type === 'checkbox' ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E31] dark:text-[#86EFAC]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Yes</span>
            </span>
          ) : field.type === 'checkboxes' && Array.isArray(val) ? (
            <div className="flex flex-wrap gap-1.5">
              {val.map((choice) => (
                <span
                  key={choice}
                  className="text-xs font-medium px-2 py-0.5 rounded-md bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41]"
                >
                  {choice}
                </span>
              ))}
            </div>
          ) : field.type === 'select' || field.type === 'radio' ? (
            <span className="inline-flex self-start text-xs font-medium px-2 py-0.5 rounded-md bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41]">
              {String(val)}
            </span>
          ) : (
            <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed break-words">
              {String(val)}
            </p>
          )}
        </div>
      );
    }

    const builtInKey = linkKey as BuiltInFieldKey;
    const bf = fieldMap[builtInKey];
    if (!bf || !bf.visible) return null;

    const currentValue = (() => {
      switch (builtInKey) {
        case 'sourceVtLink':
          return item.sourceVtLink || '';
        case 'tiktokLink':
          return item.tiktokLink || '';
        case 'youtubeLink':
          return item.youtubeLink || '';
        case 'alightMotionLink':
          return item.alightMotionLink || '';
        case 'creatorLink':
          return item.creatorLink || '';
        case 'description':
          return item.description || '';
        case 'category':
          return item.category || '';
        case 'others':
          return item.others || '';
        case 'notes':
          return item.notes || '';
        default:
          return '';
      }
    })();

    const isUrlField =
      builtInKey === 'sourceVtLink' ||
      builtInKey === 'tiktokLink' ||
      builtInKey === 'youtubeLink' ||
      builtInKey === 'alightMotionLink' ||
      builtInKey === 'creatorLink';
    const supportsInline = builtInKey !== 'category';

    return (
      <div className="mt-2.5 ml-7 p-3 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E]">
            {bf.label}
            {requiredWhenChecked && !currentValue && (
              <span className="text-[#C62828] dark:text-[#F87171] ml-1">*</span>
            )}
          </span>

          {!isQuickEditing && (
            <button
              type="button"
              onClick={() => {
                if (supportsInline) {
                  setQuickEditTaskKey(taskCompositeKey);
                  setQuickEditVal(currentValue);
                  setQuickEditError(null);
                } else {
                  setHasUnsavedChanges(false);
                  setIsEditing(true);
                }
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline cursor-pointer shrink-0"
            >
              {!currentValue && <Plus className="w-3 h-3" />}
              <span>{currentValue ? 'Edit' : 'Add'}</span>
            </button>
          )}
        </div>

        {isQuickEditing ? (
          <div className="flex flex-col gap-2 pt-0.5">
            {builtInKey === 'description' || builtInKey === 'others' || builtInKey === 'notes' ? (
              <textarea
                rows={2}
                value={quickEditVal}
                onChange={(e) => {
                  setQuickEditVal(e.target.value);
                  if (quickEditError) setQuickEditError(null);
                }}
                placeholder={bf.placeholder || `Enter ${bf.label.toLowerCase()}...`}
                autoFocus
                className="w-full bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
              />
            ) : (
              <input
                type={isUrlField ? 'url' : 'text'}
                value={quickEditVal}
                onChange={(e) => {
                  setQuickEditVal(e.target.value);
                  if (quickEditError) setQuickEditError(null);
                }}
                placeholder={bf.placeholder || `https://...`}
                autoFocus
                className="w-full bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
              />
            )}
            {quickEditError && (
              <span className="text-[11px] text-[#C62828] dark:text-[#F87171]">
                {quickEditError}
              </span>
            )}
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outlined"
                size="sm"
                onClick={() => {
                  setQuickEditTaskKey(null);
                  setQuickEditError(null);
                }}
                disabled={isQuickSaving}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="filled"
                size="sm"
                loading={isQuickSaving}
                onClick={() =>
                  handleSaveQuickLinkedField(
                    linkKey,
                    Boolean(requiredWhenChecked),
                    isUrlField
                  )
                }
              >
                Save
              </Button>
            </div>
          </div>
        ) : !currentValue ? (
          <span className="text-xs text-[#8A968E] dark:text-[#6B7C71]">Not added yet</span>
        ) : isUrlField ? (
          <a
            href={currentValue}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline min-w-0"
          >
            {builtInKey === 'tiktokLink' && <PlatformBadge platform="tiktok" />}
            {builtInKey === 'youtubeLink' && <PlatformBadge platform="youtube" />}
            <span className="truncate">{currentValue}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
          </a>
        ) : builtInKey === 'category' ? (
          <span
            className={`inline-flex self-start items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-md border ${getCategoryBadgeStyle(
              currentValue,
              categories.find((c) => c.name === currentValue)?.color
            )}`}
          >
            <Tag className="w-3 h-3" />
            <span>{currentValue}</span>
          </span>
        ) : (
          <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed break-words">
            {currentValue}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
        <button
          type="button"
          onClick={handleTopBackClick}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{backButtonLabel}</span>
        </button>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3.5 mb-4 rounded-xl bg-[#E9F4EA] dark:bg-[#133120] border border-[#C4E0C8] dark:border-[#2C5A41] text-[#1B5E31] dark:text-[#86EFAC] text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 mb-4 rounded-xl bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] text-xs flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* View Mode vs Edit Mode */}
      {isEditing ? (
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
              Edit Content
            </h1>
          </div>
          <ContentForm
            formRef={formRef}
            initialValues={item}
            onSubmit={handleUpdate}
            onCancel={() => {
              setHasUnsavedChanges(false);
              setIsEditing(false);
            }}
            onDelete={() => setShowDeleteDialog(true)}
            onDirtyChange={setHasUnsavedChanges}
            onValidationError={() => {
              leaveAfterSaveRef.current = false;
            }}
            isEditing={true}
            isSubmitting={isSaving}
            submitLabel="Update Content"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4 sm:gap-6">
          {/* Header Section with Title & Icon Actions */}
          <header className="flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-xl sm:text-3xl font-bold text-[#142018] dark:text-[#ECF2EE] tracking-tight break-words min-w-0 flex-1 leading-snug">
                {item.title}
              </h1>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setHasUnsavedChanges(false);
                    setIsEditing(true);
                  }}
                  title="Edit content"
                  aria-label="Edit content"
                  className="w-10 h-10 rounded-lg bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteDialog(true)}
                  title="Delete content"
                  aria-label="Delete content"
                  className="w-10 h-10 rounded-lg bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#C62828] dark:text-[#FCA5A5] hover:bg-[#FADBD8] dark:hover:bg-[#5B1D20] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Metadata Row under Title */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              <StatusBadge status={item.status} size="sm" />

              {item.category && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md border ${getCategoryBadgeStyle(
                    item.category,
                    categories.find((c) => c.name === item.category)?.color
                  )}`}
                >
                  <Tag className="w-3 h-3" />
                  <span>{item.category}</span>
                </span>
              )}

              {item.status === 'scheduled' && item.scheduledAt && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A665E] dark:text-[#98A89E]">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatDateTime(item.scheduledAt, item.timezone || timezone)}</span>
                </span>
              )}

              {item.status === 'live' && item.publishedAt && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A665E] dark:text-[#98A89E]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
                  <span>Published {formatDateTime(item.publishedAt, item.timezone || timezone)}</span>
                </span>
              )}
            </div>
          </header>

          {/* Main Overview Card */}
          {(showOverviewMediaPreview ||
            (item.description && !checklistLinkedKeys.has('description')) ||
            showTiktokInOverview ||
            showYoutubeInOverview) && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4 sm:gap-5">
              {showOverviewMediaPreview && (
                <MediaPreview
                  tiktokLink={previewTiktok}
                  youtubeLink={previewYoutube}
                  size="detail"
                />
              )}

              {item.description && !checklistLinkedKeys.has('description') && (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E]">
                    {fieldMap.description.label || 'Description'}
                  </span>
                  <p className="text-sm text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed break-words">
                    {item.description}
                  </p>
                </div>
              )}

              {(showTiktokInOverview || showYoutubeInOverview) && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C]">
                  {showTiktokInOverview && item.tiktokLink && (
                    <a
                      href={item.tiktokLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] hover:bg-[#ECEEE6] dark:hover:bg-[#1E2C24] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#142018] dark:text-[#ECF2EE] transition-colors max-w-full"
                    >
                      <PlatformBadge platform="tiktok" />
                      <span className="truncate max-w-[180px] sm:max-w-[240px]">{item.tiktokLink}</span>
                      <ExternalLink className="w-3 h-3 text-[#5A665E] dark:text-[#98A89E] shrink-0" />
                    </a>
                  )}
                  {showYoutubeInOverview && item.youtubeLink && (
                    <a
                      href={item.youtubeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] hover:bg-[#ECEEE6] dark:hover:bg-[#1E2C24] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#142018] dark:text-[#ECF2EE] transition-colors max-w-full"
                    >
                      <PlatformBadge platform="youtube" />
                      <span className="truncate max-w-[180px] sm:max-w-[240px]">{item.youtubeLink}</span>
                      <ExternalLink className="w-3 h-3 text-[#5A665E] dark:text-[#98A89E] shrink-0" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* To-Do */}
          {(fieldMap.todo.visible || item.checklist.length > 0) && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3.5 sm:gap-4">
              <div className="flex items-start sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                    {fieldMap.todo.label || 'To-Do'}
                  </h2>
                  <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                    Tap a task to toggle progress or reveal its linked field.
                  </p>
                </div>
                <div className="shrink-0 pt-0.5 sm:pt-0">
                  <ChecklistProgress
                    completed={item.checklist.filter((c) => c.completed).length}
                    total={item.checklist.length}
                  />
                </div>
              </div>

              {item.checklist.length === 0 ? (
                <p className="text-xs text-[#5A665E] dark:text-[#98A89E]">
                  No To-Do items added yet. Edit this content to add tasks.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                  {item.checklist.map((task) => {
                    const matchedPreset = findMatchingTodoPreset(task, formSettings.todoPresets);
                    const linkKey = matchedPreset?.linkedFieldKey;

                    return (
                      <div key={task.id} className="py-2.5 first:pt-1 last:pb-1 flex flex-col">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                          <Checkbox
                            id={`detail-task-${task.id}`}
                            checked={task.completed}
                            onChange={() => handleToggleChecklist(task.id, task.completed)}
                            label={<span className="text-sm font-medium">{task.label}</span>}
                          />

                          {task.completedAt && (
                            <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] pl-7 sm:pl-0 shrink-0 tabular-nums">
                              Done {formatDateTime(task.completedAt, item.timezone || timezone)}
                            </span>
                          )}
                        </div>

                        {task.completed && linkKey &&
                          renderLinkedFieldInDetail(
                            task.id,
                            linkKey,
                            matchedPreset?.linkedFieldRequired
                          )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Additional Box: Links, References & Notes */}
          {hasAdditionalContent && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3.5 sm:gap-4">
              <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">Additional</h2>

              {(showSourceVtInAdditional || showCreatorInAdditional || showAlightMotionInAdditional) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {showSourceVtInAdditional && item.sourceVtLink && (
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1 min-w-0">
                      <span className="text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8]">
                        {fieldMap.sourceVtLink.label}
                      </span>
                      <a
                        href={item.sourceVtLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#142018] dark:text-[#ECF2EE] hover:underline flex items-center gap-1.5 min-w-0"
                      >
                        <span className="truncate">{item.sourceVtLink}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                      </a>
                    </div>
                  )}

                  {showCreatorInAdditional && item.creatorLink && (
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1 min-w-0">
                      <span className="text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8]">
                        {fieldMap.creatorLink.label}
                      </span>
                      <a
                        href={item.creatorLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#142018] dark:text-[#ECF2EE] hover:underline flex items-center gap-1.5 min-w-0"
                      >
                        <span className="truncate">{item.creatorLink}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                      </a>
                    </div>
                  )}

                  {showAlightMotionInAdditional && item.alightMotionLink && (
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1 min-w-0">
                      <span className="text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8]">
                        {fieldMap.alightMotionLink.label}
                      </span>
                      <a
                        href={item.alightMotionLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#142018] dark:text-[#ECF2EE] hover:underline flex items-center gap-1.5 min-w-0"
                      >
                        <span className="truncate">{item.alightMotionLink}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {showOthersInAdditional && item.others && (
                <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#5A665E] dark:text-[#98A89E]">
                    {fieldMap.others.label}
                  </span>
                  <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed break-words">
                    {item.others}
                  </p>
                </div>
              )}

              {showNotesInAdditional && item.notes && (
                <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#5A665E] dark:text-[#98A89E]">
                    {fieldMap.notes.label}
                  </span>
                  <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed font-mono break-words">
                    {item.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Custom Fields Card */}
          {populatedCustomFields.length > 0 && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3.5 sm:gap-4">
              <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">Custom Fields</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {populatedCustomFields.map((field) => {
                  const val = item.customFieldValues?.[field.id];
                  const isWide = field.type === 'textarea' || field.type === 'links' || field.type === 'checkboxes';

                  return (
                    <div
                      key={field.id}
                      className={`bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5 min-w-0 ${
                        isWide ? 'sm:col-span-2' : ''
                      }`}
                    >
                      <span className="text-xs font-semibold text-[#5A665E] dark:text-[#98A89E]">
                        {field.label}
                      </span>

                      {field.type === 'link' && typeof val === 'string' && (
                        <a
                          href={val}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1.5 min-w-0"
                        >
                          <span className="truncate">{val}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      )}

                      {field.type === 'links' && Array.isArray(val) && (
                        <div className="flex flex-col gap-1.5">
                          {val.map((linkUrl, idx) => (
                            <a
                              key={idx}
                              href={linkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1.5 min-w-0"
                            >
                              <span className="truncate">{linkUrl}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}

                      {field.type === 'checkbox' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E31] dark:text-[#86EFAC]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Yes</span>
                        </span>
                      )}

                      {field.type === 'checkboxes' && Array.isArray(val) && (
                        <div className="flex flex-wrap gap-1.5">
                          {val.map((choice) => (
                            <span
                              key={choice}
                              className="text-xs font-medium px-2 py-0.5 rounded-md bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41]"
                            >
                              {choice}
                            </span>
                          ))}
                        </div>
                      )}

                      {(field.type === 'select' || field.type === 'radio') && (
                        <span className="inline-flex self-start text-xs font-medium px-2.5 py-0.5 rounded-md bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41]">
                          {String(val)}
                        </span>
                      )}

                      {field.type === 'textarea' && (
                        <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed break-words">
                          {String(val)}
                        </p>
                      )}

                      {(field.type === 'text' || field.type === 'number' || field.type === 'date') && (
                        <span className="text-sm font-medium text-[#142018] dark:text-[#ECF2EE] break-words">
                          {String(val)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Publishing Reminder Card (Very Bottom) */}
          {fieldMap.reminder.visible && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3.5 sm:gap-4">
              <div className="flex items-start sm:items-center justify-between gap-2.5">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      item.status === 'scheduled' && item.reminderEnabled
                        ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                        : 'bg-[#F1F3EC] text-[#5A665E] dark:bg-[#1E2C24] dark:text-[#98A89E]'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                      {fieldMap.reminder.label}
                    </h2>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E] leading-snug">
                      {item.status === 'scheduled'
                        ? 'Scheduled notification alerts prior to publishing'
                        : 'Reminders are active for scheduled content'}
                    </p>
                  </div>
                </div>

                {item.status === 'scheduled' && (
                  <span
                    className={`text-[11px] sm:text-xs px-2.5 py-0.5 sm:py-1 rounded-full font-medium border whitespace-nowrap shrink-0 ${
                      item.reminderEnabled
                        ? 'bg-[#E9F4EA] text-[#1B5E31] border-[#C4E0C8] dark:bg-[#133120] dark:text-[#86EFAC] dark:border-[#2C5A41]'
                        : 'bg-[#F1F3EC] text-[#5A665E] border-[#E4E6DE] dark:bg-[#1E2C24] dark:text-[#98A89E] dark:border-[#28362D]'
                    }`}
                  >
                    {item.reminderEnabled ? 'Active' : 'Disabled'}
                  </span>
                )}
              </div>

              {item.status === 'scheduled' ? (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs">
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1">
                      <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] font-medium">
                        Scheduled Publication Time
                      </span>
                      <span className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                        {item.scheduledAt ? formatDateTime(item.scheduledAt, item.timezone || timezone) : 'Not specified'}
                      </span>
                    </div>

                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1">
                      <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] font-medium">
                        Reminder Timing
                      </span>
                      <span className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                        {item.reminderEnabled
                          ? item.reminderMinutesBefore === 0
                            ? 'At scheduled time'
                            : `${item.reminderMinutesBefore} minutes before`
                          : 'Disabled'}
                      </span>
                    </div>
                  </div>

                  {item.reminderEnabled && item.scheduledAt && (
                    <div className="p-3 rounded-lg bg-[#E9F1E5]/70 dark:bg-[#1D3E2C]/60 border border-[#CFE0C8] dark:border-[#2C5A41] text-xs text-[#142018] dark:text-[#ECF2EE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start sm:items-center gap-2">
                        <Clock className="w-4 h-4 text-[#19422D] dark:text-[#6EE7A8] shrink-0 mt-0.5 sm:mt-0" />
                        <span>
                          Notification alert triggers on{' '}
                          <strong className="text-[#19422D] dark:text-[#6EE7A8] font-semibold">
                            {formatDateTime(
                              new Date(new Date(item.scheduledAt).getTime() - (item.reminderMinutesBefore || 0) * 60 * 1000).toISOString(),
                              item.timezone || timezone
                            )}
                          </strong>
                        </span>
                      </div>

                      <Button
                        variant="outlined"
                        size="sm"
                        className="self-end sm:self-auto"
                        onClick={async () => {
                          const res = await sendTestNotification();
                          setSuccessMsg(res.message);
                          setTimeout(() => setSuccessMsg(null), 4000);
                        }}
                      >
                        Test Alert
                      </Button>
                    </div>
                  )}

                  <div className="flex justify-end pt-0.5">
                    <Button
                      variant="outlined"
                      size="sm"
                      className="w-full sm:w-auto"
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setHasUnsavedChanges(false);
                        setIsEditing(true);
                      }}
                    >
                      Adjust Reminder Settings
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#5A665E] dark:text-[#98A89E] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <span className="leading-relaxed">
                    {item.status === 'draft'
                      ? 'This item is in Draft. Switch status to Scheduled to set a publishing reminder.'
                      : 'This item has already been published. Reminders are configured for scheduled content.'}
                  </span>
                  {item.status === 'draft' && (
                    <Button
                      variant="tonal"
                      size="sm"
                      className="w-full sm:w-auto shrink-0"
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setHasUnsavedChanges(false);
                        setIsEditing(true);
                      }}
                    >
                      Edit & Schedule
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Timestamps footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-[#5A665E] dark:text-[#98A89E] px-1">
            <span>Created: {formatDateTime(item.createdAt, item.timezone || timezone)}</span>
            <span>Updated: {formatDateTime(item.updatedAt, item.timezone || timezone)}</span>
          </div>
        </div>
      )}

      {/* Unsaved Changes Alert Dialog */}
      <ConfirmDialog
        isOpen={showUnsavedDialog}
        onDismiss={() => setShowUnsavedDialog(false)}
        onClose={() => {
          setShowUnsavedDialog(false);
          setHasUnsavedChanges(false);
          setIsEditing(false);
          navigate(returnPath);
        }}
        title="Unsaved Changes"
        description="You already made changes to this content. Would you like to save your changes before returning to the content list?"
        cancelLabel="Discard Changes"
        confirmLabel="Save Changes"
        loading={isSaving}
        onConfirm={() => {
          setShowUnsavedDialog(false);
          leaveAfterSaveRef.current = true;
          formRef.current?.requestSubmit();
        }}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        title="Delete Content Item?"
        description={`Are you sure you want to delete "${item.title}"? This will permanently remove it from Firestore, your content list, and the weekly calendar.`}
        confirmLabel="Delete Item"
        isDestructive
        loading={isDeleting}
        onConfirm={handleDelete}
      />
    </div>
  );
};
