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
import {
  scheduleContentReminder,
  cancelContentReminder,
  sendTestNotification,
} from '../../../lib/notifications';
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
import { StatusBadge, ChecklistProgress } from '../../../components/ui/Badges';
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
} from 'lucide-react';

const CollapsibleText: React.FC<{
  text: string;
  mono?: boolean;
}> = ({ text, mono = false }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > 180 || text.split('\n').length > 3;

  return (
    <div className="flex flex-col items-start gap-1">
      <p
        className={`text-xs sm:text-[13px] text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed break-words ${
          mono ? 'font-mono' : ''
        } ${!expanded && isLong ? 'line-clamp-3' : ''}`}
      >
        {text}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-[11px] font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline cursor-pointer"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
};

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

  // Per-task inline draft & edit tracking (supports multiple checked empty tasks cleanly)
  const [editingTaskKeys, setEditingTaskKeys] = useState<Record<string, boolean>>({});
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, string>>({});
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [savingTaskKeys, setSavingTaskKeys] = useState<Record<string, boolean>>({});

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
          setSuccessMsg(
            'Changes saved. Note: The scheduled reminder time for this item has already passed.'
          );
        } else if (result.success) {
          setSuccessMsg(
            result.message
              ? `Changes saved. ${result.message}`
              : 'Changes and publishing reminder updated successfully.'
          );
        } else {
          setSuccessMsg(
            'Changes saved. (Reminder was not scheduled: ' +
              (result.message || 'permission required') +
              ')'
          );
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
              ? {
                  ...t,
                  completed: !currentCompleted,
                  completedAt: !currentCompleted ? new Date().toISOString() : null,
                }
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

  const handleSaveInlineLinkedField = async (
    taskCompositeKey: string,
    linkKey: string,
    rawValue: string,
    isRequired: boolean,
    isUrlType: boolean
  ) => {
    if (!user || !item) return;
    const trimmed = rawValue.trim();
    if (isRequired && !trimmed) {
      setInlineErrors((prev) => ({
        ...prev,
        [taskCompositeKey]: 'Required when checked.',
      }));
      return;
    }
    if (isUrlType && trimmed && !isValidQuickUrl(trimmed)) {
      setInlineErrors((prev) => ({
        ...prev,
        [taskCompositeKey]: 'Enter a valid URL starting with http:// or https://',
      }));
      return;
    }

    setSavingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: true }));
    setInlineErrors((prev) => {
      const next = { ...prev };
      delete next[taskCompositeKey];
      return next;
    });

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
      setItem((prev) =>
        prev ? { ...prev, ...updates, updatedAt: new Date().toISOString() } : prev
      );
      setEditingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: false }));
      setInlineDrafts((prev) => {
        const next = { ...prev };
        delete next[taskCompositeKey];
        return next;
      });
    } catch (err: any) {
      setInlineErrors((prev) => ({
        ...prev,
        [taskCompositeKey]: err?.message || 'Failed to save.',
      }));
    } finally {
      setSavingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: false }));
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
        <h2 className="text-lg font-semibold text-[#142018] dark:text-[#ECF2EE]">
          Content Not Found
        </h2>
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

  // Media preview (left column top)
  const previewTiktok =
    item.tiktokLink && (!checklistLinkedKeys.has('tiktokLink') || checkedLinkedKeys.has('tiktokLink'))
      ? item.tiktokLink
      : undefined;
  const previewYoutube =
    item.youtubeLink &&
    (!checklistLinkedKeys.has('youtubeLink') || checkedLinkedKeys.has('youtubeLink'))
      ? item.youtubeLink
      : undefined;
  const showOverviewMediaPreview = Boolean(
    fieldMap.mediaPreview.visible && (previewTiktok || previewYoutube)
  );

  // Categorized Metadata fields (all rendered cleanly below thumbnail in the left column)
  type MetadataEntry = {
    key: string;
    label: string;
    type: 'text' | 'url' | 'mono';
    value: string;
    wide?: boolean;
  };

  const infoEntries: MetadataEntry[] = [];
  const sortedBuiltIns = [...formSettings.builtInFields].sort((a, b) => a.order - b.order);

  for (const bf of sortedBuiltIns) {
    if (!bf.visible || checklistLinkedKeys.has(bf.key)) continue;
    if (bf.key === 'description' && item.description) {
      infoEntries.push({
        key: 'description',
        label: bf.label,
        type: 'text',
        value: item.description,
        wide: true,
      });
    } else if (bf.key === 'sourceVtLink' && item.sourceVtLink) {
      infoEntries.push({
        key: 'sourceVtLink',
        label: bf.label,
        type: 'url',
        value: item.sourceVtLink,
      });
    } else if (bf.key === 'creatorLink' && item.creatorLink) {
      infoEntries.push({
        key: 'creatorLink',
        label: bf.label,
        type: 'url',
        value: item.creatorLink,
      });
    } else if (bf.key === 'alightMotionLink' && item.alightMotionLink) {
      infoEntries.push({
        key: 'alightMotionLink',
        label: bf.label,
        type: 'url',
        value: item.alightMotionLink,
      });
    } else if (bf.key === 'tiktokLink' && item.tiktokLink) {
      infoEntries.push({
        key: 'tiktokLink',
        label: bf.label,
        type: 'url',
        value: item.tiktokLink,
      });
    } else if (bf.key === 'youtubeLink' && item.youtubeLink) {
      infoEntries.push({
        key: 'youtubeLink',
        label: bf.label,
        type: 'url',
        value: item.youtubeLink,
      });
    }
  }

  const additionalEntries: MetadataEntry[] = [];
  if (fieldMap.others.visible && item.others && !checklistLinkedKeys.has('others')) {
    additionalEntries.push({
      key: 'others',
      label: fieldMap.others.label,
      type: 'text',
      value: item.others,
      wide: true,
    });
  }
  if (fieldMap.notes.visible && item.notes && !checklistLinkedKeys.has('notes')) {
    additionalEntries.push({
      key: 'notes',
      label: fieldMap.notes.label,
      type: 'mono',
      value: item.notes,
      wide: true,
    });
  }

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
    const isSavingThis = Boolean(savingTaskKeys[taskCompositeKey]);
    const inlineError = inlineErrors[taskCompositeKey];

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

      const isEditingThis =
        Boolean(editingTaskKeys[taskCompositeKey]) || (supportsInlineInput && !hasVal);
      const draftVal =
        inlineDrafts[taskCompositeKey] !== undefined
          ? inlineDrafts[taskCompositeKey]
          : hasVal
          ? String(val)
          : '';

      return (
        <div className="mt-1.5 ml-7 flex flex-col gap-1">
          {isEditingThis && supportsInlineInput ? (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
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
                  value={draftVal}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setInlineDrafts((prev) => ({ ...prev, [taskCompositeKey]: nextVal }));
                    if (inlineError) {
                      setInlineErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[taskCompositeKey];
                        return copy;
                      });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveInlineLinkedField(
                        taskCompositeKey,
                        linkKey,
                        draftVal,
                        Boolean(requiredWhenChecked),
                        field.type === 'link'
                      );
                    }
                  }}
                  placeholder={`${field.placeholder || field.label}${
                    requiredWhenChecked ? ' *' : ''
                  }`}
                  className="flex-1 min-w-0 bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-2.5 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                />
                <Button
                  type="button"
                  variant="filled"
                  size="sm"
                  loading={isSavingThis}
                  onClick={() =>
                    handleSaveInlineLinkedField(
                      taskCompositeKey,
                      linkKey,
                      draftVal,
                      Boolean(requiredWhenChecked),
                      field.type === 'link'
                    )
                  }
                >
                  Save
                </Button>
                {hasVal && (
                  <Button
                    type="button"
                    variant="outlined"
                    size="sm"
                    disabled={isSavingThis}
                    onClick={() => {
                      setEditingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: false }));
                      setInlineDrafts((prev) => {
                        const copy = { ...prev };
                        delete copy[taskCompositeKey];
                        return copy;
                      });
                      setInlineErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[taskCompositeKey];
                        return copy;
                      });
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
              {inlineError && (
                <span className="text-[11px] text-[#C62828] dark:text-[#F87171]">
                  {inlineError}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="min-w-0 flex-1">
                {!hasVal ? (
                  <span className="text-xs text-[#8A968E] dark:text-[#6B7C71]">
                    {field.label} not set
                  </span>
                ) : field.type === 'link' && typeof val === 'string' ? (
                  <a
                    href={val}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={val}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline max-w-full"
                  >
                    <span className="truncate">{val}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ) : field.type === 'links' && Array.isArray(val) ? (
                  <div className="flex flex-col gap-0.5">
                    {val.map((linkUrl, i) => (
                      <a
                        key={i}
                        href={linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={linkUrl}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline max-w-full"
                      >
                        <span className="truncate">{linkUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                ) : field.type === 'checkbox' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E31] dark:text-[#86EFAC]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{field.label}: Yes</span>
                  </span>
                ) : field.type === 'checkboxes' && Array.isArray(val) ? (
                  <span className="text-xs text-[#142018] dark:text-[#ECF2EE]">
                    {val.join(', ')}
                  </span>
                ) : (
                  <span className="text-xs text-[#142018] dark:text-[#ECF2EE] break-words">
                    {String(val)}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (supportsInlineInput) {
                    setInlineDrafts((prev) => ({
                      ...prev,
                      [taskCompositeKey]: hasVal ? String(val) : '',
                    }));
                    setEditingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: true }));
                  } else {
                    setHasUnsavedChanges(false);
                    setIsEditing(true);
                  }
                }}
                className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#19422D] dark:hover:text-[#6EE7A8] shrink-0 cursor-pointer"
              >
                {hasVal ? 'Edit' : 'Add'}
              </button>
            </div>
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

    const isEditingThis =
      Boolean(editingTaskKeys[taskCompositeKey]) || (supportsInline && !currentValue);
    const draftVal =
      inlineDrafts[taskCompositeKey] !== undefined
        ? inlineDrafts[taskCompositeKey]
        : currentValue;

    return (
      <div className="mt-1.5 ml-7 flex flex-col gap-1">
        {isEditingThis && supportsInline ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              {builtInKey === 'description' ||
              builtInKey === 'others' ||
              builtInKey === 'notes' ? (
                <textarea
                  rows={2}
                  value={draftVal}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setInlineDrafts((prev) => ({ ...prev, [taskCompositeKey]: nextVal }));
                    if (inlineError) {
                      setInlineErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[taskCompositeKey];
                        return copy;
                      });
                    }
                  }}
                  placeholder={`${bf.placeholder || bf.label}${requiredWhenChecked ? ' *' : ''}`}
                  className="flex-1 min-w-0 bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-2.5 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                />
              ) : (
                <input
                  type={isUrlField ? 'url' : 'text'}
                  value={draftVal}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setInlineDrafts((prev) => ({ ...prev, [taskCompositeKey]: nextVal }));
                    if (inlineError) {
                      setInlineErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[taskCompositeKey];
                        return copy;
                      });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveInlineLinkedField(
                        taskCompositeKey,
                        linkKey,
                        draftVal,
                        Boolean(requiredWhenChecked),
                        isUrlField
                      );
                    }
                  }}
                  placeholder={`${bf.placeholder || 'https://...'}${
                    requiredWhenChecked ? ' (required)' : ''
                  }`}
                  className="flex-1 min-w-0 bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-2.5 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                />
              )}

              <Button
                type="button"
                variant="filled"
                size="sm"
                loading={isSavingThis}
                onClick={() =>
                  handleSaveInlineLinkedField(
                    taskCompositeKey,
                    linkKey,
                    draftVal,
                    Boolean(requiredWhenChecked),
                    isUrlField
                  )
                }
              >
                Save
              </Button>

              {currentValue && (
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  disabled={isSavingThis}
                  onClick={() => {
                    setEditingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: false }));
                    setInlineDrafts((prev) => {
                      const copy = { ...prev };
                      delete copy[taskCompositeKey];
                      return copy;
                    });
                    setInlineErrors((prev) => {
                      const copy = { ...prev };
                      delete copy[taskCompositeKey];
                      return copy;
                    });
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>

            {inlineError && (
              <span className="text-[11px] text-[#C62828] dark:text-[#F87171]">
                {inlineError}
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              {!currentValue ? (
                <span className="text-xs text-[#8A968E] dark:text-[#6B7C71]">
                  {bf.label} not set
                </span>
              ) : isUrlField ? (
                <a
                  href={currentValue}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={currentValue}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline max-w-full"
                >
                  <span className="truncate">{currentValue}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                </a>
              ) : builtInKey === 'category' ? (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-md border ${getCategoryBadgeStyle(
                    currentValue,
                    categories.find((c) => c.name === currentValue)?.color
                  )}`}
                >
                  <Tag className="w-3 h-3" />
                  <span>{currentValue}</span>
                </span>
              ) : (
                <CollapsibleText text={currentValue} mono={builtInKey === 'notes'} />
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (supportsInline) {
                  setInlineDrafts((prev) => ({ ...prev, [taskCompositeKey]: currentValue }));
                  setEditingTaskKeys((prev) => ({ ...prev, [taskCompositeKey]: true }));
                } else {
                  setHasUnsavedChanges(false);
                  setIsEditing(true);
                }
              }}
              className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#19422D] dark:hover:text-[#6EE7A8] shrink-0 cursor-pointer"
            >
              {currentValue ? 'Edit' : 'Add'}
            </button>
          </div>
        )}
      </div>
    );
  };

  const hasAnyMetadataGroups =
    infoEntries.length > 0 || additionalEntries.length > 0 || populatedCustomFields.length > 0;
  const showTodoCard = fieldMap.todo.visible || item.checklist.length > 0;
  const showReminderCard = fieldMap.reminder.visible && item.status === 'scheduled';

  return (
    <div
      className={`flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 mx-auto w-full ${
        isEditing ? 'max-w-3xl' : 'max-w-6xl'
      }`}
    >
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-3 mb-4">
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
        <div className="flex flex-col gap-5">
          {/* Header Section with Title & Icon Actions */}
          <header className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#142018] dark:text-[#ECF2EE] tracking-tight break-words min-w-0 flex-1 leading-snug">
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
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteDialog(true)}
                  title="Delete content"
                  aria-label="Delete content"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#C62828] dark:text-[#FCA5A5] hover:bg-[#FADBD8] dark:hover:bg-[#5B1D20] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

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
                  <span>
                    Published {formatDateTime(item.publishedAt, item.timezone || timezone)}
                  </span>
                </span>
              )}
            </div>
          </header>

          {/* Two-Column Content Detail Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Thumbnail + Categorized Metadata */}
            <div
              className={`${
                showTodoCard || showReminderCard ? 'lg:col-span-6' : 'lg:col-span-12'
              } flex flex-col gap-4 min-w-0`}
            >
              {showOverviewMediaPreview && (
                <MediaPreview
                  tiktokLink={previewTiktok}
                  youtubeLink={previewYoutube}
                  size="detail"
                />
              )}

              {/* Unified Metadata Card grouped cleanly by category */}
              <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-5 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
                {!hasAnyMetadataGroups && (
                  <p className="text-xs text-[#5A665E] dark:text-[#98A89E]">
                    No metadata details added yet.
                  </p>
                )}

                {/* Category 1: Content Info */}
                {infoEntries.length > 0 && (
                  <section className="flex flex-col gap-2.5">
                    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
                      Content Info
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                      {infoEntries.map((entry) => (
                        <div
                          key={entry.key}
                          className={`flex flex-col gap-0.5 min-w-0 ${
                            entry.wide ? 'sm:col-span-2' : ''
                          }`}
                        >
                          <span className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E]">
                            {entry.label}
                          </span>
                          {entry.type === 'url' ? (
                            <a
                              href={entry.value}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={entry.value}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline max-w-full"
                            >
                              <span className="truncate">{entry.value}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                            </a>
                          ) : (
                            <CollapsibleText text={entry.value} />
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Category 2: Additional */}
                {additionalEntries.length > 0 && (
                  <section
                    className={`flex flex-col gap-2.5 ${
                      infoEntries.length > 0
                        ? 'pt-3.5 border-t border-[#ECEEE7] dark:border-[#26362C]'
                        : ''
                    }`}
                  >
                    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
                      Additional
                    </h2>
                    <div className="flex flex-col gap-3">
                      {additionalEntries.map((entry) => (
                        <div key={entry.key} className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E]">
                            {entry.label}
                          </span>
                          <CollapsibleText text={entry.value} mono={entry.type === 'mono'} />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Category 3: Custom Fields */}
                {populatedCustomFields.length > 0 && (
                  <section
                    className={`flex flex-col gap-2.5 ${
                      infoEntries.length > 0 || additionalEntries.length > 0
                        ? 'pt-3.5 border-t border-[#ECEEE7] dark:border-[#26362C]'
                        : ''
                    }`}
                  >
                    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
                      Custom Fields
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                      {populatedCustomFields.map((field) => {
                        const val = item.customFieldValues?.[field.id];
                        const isWide =
                          field.type === 'textarea' ||
                          field.type === 'links' ||
                          field.type === 'checkboxes';

                        return (
                          <div
                            key={field.id}
                            className={`flex flex-col gap-0.5 min-w-0 ${
                              isWide ? 'sm:col-span-2' : ''
                            }`}
                          >
                            <span className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E]">
                              {field.label}
                            </span>

                            {field.type === 'link' && typeof val === 'string' && (
                              <a
                                href={val}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={val}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline max-w-full"
                              >
                                <span className="truncate">{val}</span>
                                <ExternalLink className="w-3 h-3 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                              </a>
                            )}

                            {field.type === 'links' && Array.isArray(val) && (
                              <div className="flex flex-col gap-1">
                                {val.map((linkUrl, idx) => (
                                  <a
                                    key={idx}
                                    href={linkUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={linkUrl}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline max-w-full"
                                  >
                                    <span className="truncate">{linkUrl}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                                  </a>
                                ))}
                              </div>
                            )}

                            {field.type === 'checkbox' && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E31] dark:text-[#86EFAC]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Yes</span>
                              </span>
                            )}

                            {field.type === 'checkboxes' && Array.isArray(val) && (
                              <div className="flex flex-wrap gap-1">
                                {val.map((choice) => (
                                  <span
                                    key={choice}
                                    className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41]"
                                  >
                                    {choice}
                                  </span>
                                ))}
                              </div>
                            )}

                            {(field.type === 'select' || field.type === 'radio') && (
                              <span className="inline-flex self-start text-[11px] font-medium px-2 py-0.5 rounded bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] border border-[#CFE0C8] dark:border-[#2C5A41]">
                                {String(val)}
                              </span>
                            )}

                            {field.type === 'textarea' && <CollapsibleText text={String(val)} />}

                            {(field.type === 'text' ||
                              field.type === 'number' ||
                              field.type === 'date') && (
                              <span className="text-xs sm:text-[13px] font-medium text-[#142018] dark:text-[#ECF2EE] break-words">
                                {String(val)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Compact Timestamps Footer */}
                <div className="pt-3 border-t border-[#ECEEE7] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-[#5A665E] dark:text-[#98A89E] tabular-nums">
                  <span>Created {formatDateTime(item.createdAt, item.timezone || timezone)}</span>
                  <span>Updated {formatDateTime(item.updatedAt, item.timezone || timezone)}</span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: To-Do (+ Publishing Reminder ONLY when Scheduled) */}
            {(showTodoCard || showReminderCard) && (
              <div className="lg:col-span-6 flex flex-col gap-4 min-w-0">
                {showTodoCard && (
                  <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-5 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                        {fieldMap.todo.label || 'To-Do'}
                      </h2>
                      <ChecklistProgress
                        completed={item.checklist.filter((c) => c.completed).length}
                        total={item.checklist.length}
                      />
                    </div>

                    {item.checklist.length === 0 ? (
                      <p className="text-xs text-[#5A665E] dark:text-[#98A89E]">No tasks yet.</p>
                    ) : (
                      <div className="flex flex-col divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                        {item.checklist.map((task) => {
                          const matchedPreset = findMatchingTodoPreset(
                            task,
                            formSettings.todoPresets
                          );
                          const linkKey = matchedPreset?.linkedFieldKey;

                          return (
                            <div
                              key={task.id}
                              className="py-2.5 first:pt-1 last:pb-1 flex flex-col"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <Checkbox
                                  id={`detail-task-${task.id}`}
                                  checked={task.completed}
                                  onChange={() =>
                                    handleToggleChecklist(task.id, task.completed)
                                  }
                                  label={<span className="text-sm font-medium">{task.label}</span>}
                                />

                                {task.completedAt && (
                                  <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] shrink-0 tabular-nums hidden sm:inline">
                                    {formatDateTime(task.completedAt, item.timezone || timezone)}
                                  </span>
                                )}
                              </div>

                              {task.completed &&
                                linkKey &&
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

                {showReminderCard && (
                  <div className="bg-white dark:bg-[#17221C] rounded-xl p-4 sm:p-5 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            item.reminderEnabled
                              ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                              : 'bg-[#F1F3EC] text-[#5A665E] dark:bg-[#1E2C24] dark:text-[#98A89E]'
                          }`}
                        >
                          <Bell className="w-4 h-4" />
                        </div>
                        <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE] truncate">
                          {fieldMap.reminder.label}
                        </h2>
                      </div>

                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium border whitespace-nowrap shrink-0 ${
                          item.reminderEnabled
                            ? 'bg-[#E9F4EA] text-[#1B5E31] border-[#C4E0C8] dark:bg-[#133120] dark:text-[#86EFAC] dark:border-[#2C5A41]'
                            : 'bg-[#F1F3EC] text-[#5A665E] border-[#E4E6DE] dark:bg-[#1E2C24] dark:text-[#98A89E] dark:border-[#28362D]'
                        }`}
                      >
                        {item.reminderEnabled ? 'Active' : 'Disabled'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                          Scheduled Time
                        </span>
                        <span className="font-semibold text-[#142018] dark:text-[#ECF2EE]">
                          {item.scheduledAt
                            ? formatDateTime(item.scheduledAt, item.timezone || timezone)
                            : 'Not set'}
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                          Alert Timing
                        </span>
                        <span className="font-semibold text-[#142018] dark:text-[#ECF2EE]">
                          {item.reminderEnabled
                            ? item.reminderMinutesBefore === 0
                              ? 'At scheduled time'
                              : `${item.reminderMinutesBefore} min before`
                            : 'Disabled'}
                        </span>
                      </div>
                    </div>

                    {item.reminderEnabled && item.scheduledAt && (
                      <div className="p-2.5 rounded-lg bg-[#E9F1E5]/70 dark:bg-[#1D3E2C]/60 border border-[#CFE0C8] dark:border-[#2C5A41] text-xs text-[#142018] dark:text-[#ECF2EE] flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />
                          <span>
                            {formatDateTime(
                              new Date(
                                new Date(item.scheduledAt).getTime() -
                                  (item.reminderMinutesBefore || 0) * 60 * 1000
                              ).toISOString(),
                              item.timezone || timezone
                            )}
                          </span>
                        </span>

                        <Button
                          variant="outlined"
                          size="sm"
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

                    <div className="flex justify-end">
                      <Button
                        variant="outlined"
                        size="sm"
                        icon={<Edit3 className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setHasUnsavedChanges(false);
                          setIsEditing(true);
                        }}
                      >
                        Adjust Reminder
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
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
