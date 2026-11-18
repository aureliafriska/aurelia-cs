import React, { useState, useEffect } from 'react';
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
  createDefaultFormSettings,
  getBuiltInFieldMap,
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const returnPath = (location.state as any)?.from || '/content';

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
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Error updating item:', err);
      setErrorMsg(err.message || 'Failed to save changes. Your inputs are preserved.');
    } finally {
      setIsSaving(false);
    }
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

  const populatedCustomFields = customFields.filter((field) => {
    const val = item.customFieldValues?.[field.id];
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val) && val.length === 0) return false;
    if (typeof val === 'boolean' && !val) return false;
    return true;
  });

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full">
      {/* Top Back Navigation */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={() => (isEditing ? setIsEditing(false) : navigate(returnPath))}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{isEditing ? 'Discard & View' : returnPath.includes('calendar') ? 'Back to Calendar' : 'Back to Content'}</span>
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
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#4F6354] dark:text-[#8FB49B] mb-1">
              <span className="w-3 h-[1.5px] bg-[#19422D] dark:bg-[#6EE7A8] inline-block" aria-hidden="true" />
              <span>Edit Mode</span>
            </div>
            <h1 className="text-2xl font-bold text-[#142018] dark:text-[#ECF2EE]">Edit Content</h1>
          </div>
          <ContentForm
            initialValues={item}
            onSubmit={handleUpdate}
            onCancel={() => setIsEditing(false)}
            onDelete={() => setShowDeleteDialog(true)}
            isEditing={true}
            isSubmitting={isSaving}
            submitLabel="Update Content"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Header Section matching Dayline Detail Screen */}
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#4F6354] dark:text-[#8FB49B] mb-1.5">
                <span className="w-3 h-[1.5px] bg-[#19422D] dark:bg-[#6EE7A8] inline-block" aria-hidden="true" />
                <span>Content Workspace</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#142018] dark:text-[#ECF2EE] tracking-tight break-words">
                {item.title}
              </h1>

              {/* Metadata Row under Title */}
              <div className="flex flex-wrap items-center gap-2.5 mt-2.5">
                <StatusBadge status={item.status} size="sm" />

                {item.category && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-md border ${getCategoryBadgeStyle(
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
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatDateTime(item.scheduledAt, item.timezone || timezone)}</span>
                  </span>
                )}

                {item.status === 'live' && item.publishedAt && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A665E] dark:text-[#98A89E]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                    <span>Published {formatDateTime(item.publishedAt, item.timezone || timezone)}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outlined"
                size="md"
                icon={<Edit3 className="w-4 h-4" />}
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

          {/* Main Overview Card */}
          {(fieldMap.mediaPreview.visible || item.description || item.tiktokLink || item.youtubeLink) && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-5">
              {fieldMap.mediaPreview.visible && (
                <MediaPreview
                  tiktokLink={item.tiktokLink}
                  youtubeLink={item.youtubeLink}
                  size="detail"
                />
              )}

              {item.description && (
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E]">
                    {fieldMap.description.label || 'Description'}
                  </span>
                  <p className="text-sm text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed">
                    {item.description}
                  </p>
                </div>
              )}

              {(item.tiktokLink || item.youtubeLink) && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C]">
                  {item.tiktokLink && (
                    <a
                      href={item.tiktokLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] hover:bg-[#ECEEE6] dark:hover:bg-[#1E2C24] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#142018] dark:text-[#ECF2EE] transition-colors"
                    >
                      <PlatformBadge platform="tiktok" />
                      <span className="truncate max-w-[200px]">{item.tiktokLink}</span>
                      <ExternalLink className="w-3 h-3 text-[#5A665E] dark:text-[#98A89E]" />
                    </a>
                  )}
                  {item.youtubeLink && (
                    <a
                      href={item.youtubeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] hover:bg-[#ECEEE6] dark:hover:bg-[#1E2C24] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#142018] dark:text-[#ECF2EE] transition-colors"
                    >
                      <PlatformBadge platform="youtube" />
                      <span className="truncate max-w-[200px]">{item.youtubeLink}</span>
                      <ExternalLink className="w-3 h-3 text-[#5A665E] dark:text-[#98A89E]" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Publishing Reminder Card */}
          {fieldMap.reminder.visible && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      item.status === 'scheduled' && item.reminderEnabled
                        ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                        : 'bg-[#F1F3EC] text-[#5A665E] dark:bg-[#1E2C24] dark:text-[#98A89E]'
                    }`}
                  >
                    <Bell className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                      {fieldMap.reminder.label}
                    </h2>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E]">
                      {item.status === 'scheduled'
                        ? 'Scheduled notification alerts prior to publishing'
                        : 'Reminders are active for scheduled content items'}
                    </p>
                  </div>
                </div>

                {item.status === 'scheduled' && (
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                      item.reminderEnabled
                        ? 'bg-[#E9F4EA] text-[#1B5E31] border-[#C4E0C8] dark:bg-[#133120] dark:text-[#86EFAC] dark:border-[#2C5A41]'
                        : 'bg-[#F1F3EC] text-[#5A665E] border-[#E4E6DE] dark:bg-[#1E2C24] dark:text-[#98A89E] dark:border-[#28362D]'
                    }`}
                  >
                    {item.reminderEnabled ? 'Reminder Active' : 'Reminder Disabled'}
                  </span>
                )}
              </div>

              {item.status === 'scheduled' ? (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1">
                      <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] font-medium">
                        Scheduled Publication Time
                      </span>
                      <span className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                        {item.scheduledAt ? formatDateTime(item.scheduledAt, item.timezone || timezone) : 'Not specified'}
                      </span>
                    </div>

                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1">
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
                    <div className="p-3.5 rounded-lg bg-[#E9F1E5]/70 dark:bg-[#1D3E2C]/60 border border-[#CFE0C8] dark:border-[#2C5A41] text-xs text-[#142018] dark:text-[#ECF2EE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />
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

                  <div className="flex justify-end pt-1">
                    <Button
                      variant="outlined"
                      size="sm"
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => setIsEditing(true)}
                    >
                      Adjust Reminder Settings
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#5A665E] dark:text-[#98A89E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>
                    {item.status === 'draft'
                      ? 'This item is in Draft. Switch status to Scheduled to set a publishing reminder.'
                      : 'This item has already been published. Reminders are configured for scheduled content.'}
                  </span>
                  {item.status === 'draft' && (
                    <Button
                      variant="tonal"
                      size="sm"
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => setIsEditing(true)}
                    >
                      Edit & Schedule
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* To-Do */}
          {(fieldMap.todo.visible || item.checklist.length > 0) && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                    {fieldMap.todo.label || 'To-Do'}
                  </h2>
                  <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                    Click any checkbox to immediately update task progress.
                  </p>
                </div>
                <ChecklistProgress
                  completed={item.checklist.filter((c) => c.completed).length}
                  total={item.checklist.length}
                />
              </div>

              {item.checklist.length === 0 ? (
                <p className="text-xs text-[#5A665E] dark:text-[#98A89E]">
                  No To-Do items added yet. Edit this content to add tasks.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                  {item.checklist.map((task) => (
                    <div key={task.id} className="flex items-center justify-between py-2.5">
                      <Checkbox
                        id={`detail-task-${task.id}`}
                        checked={task.completed}
                        onChange={() => handleToggleChecklist(task.id, task.completed)}
                        label={<span className="text-sm font-medium">{task.label}</span>}
                      />

                      {task.completedAt && (
                        <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                          Done {formatDateTime(task.completedAt, item.timezone || timezone)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Additional Box: Links, References & Notes */}
          {(item.alightMotionLink || item.creatorLink || item.others || item.notes) && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
              <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">Additional</h2>

              {(item.alightMotionLink || item.creatorLink) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {item.alightMotionLink && (
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8]">
                        {fieldMap.alightMotionLink.label}
                      </span>
                      <a
                        href={item.alightMotionLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#142018] dark:text-[#ECF2EE] hover:underline flex items-center gap-1.5 truncate"
                      >
                        <span className="truncate">{item.alightMotionLink}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                      </a>
                    </div>
                  )}

                  {item.creatorLink && (
                    <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-[#19422D] dark:text-[#6EE7A8]">
                        {fieldMap.creatorLink.label}
                      </span>
                      <a
                        href={item.creatorLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#142018] dark:text-[#ECF2EE] hover:underline flex items-center gap-1.5 truncate"
                      >
                        <span className="truncate">{item.creatorLink}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#5A665E] dark:text-[#98A89E]" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {item.others && (
                <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#5A665E] dark:text-[#98A89E]">
                    {fieldMap.others.label}
                  </span>
                  <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed">
                    {item.others}
                  </p>
                </div>
              )}

              {item.notes && (
                <div className="bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#5A665E] dark:text-[#98A89E]">
                    {fieldMap.notes.label}
                  </span>
                  <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed font-mono">
                    {item.notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Custom Fields Card */}
          {populatedCustomFields.length > 0 && (
            <div className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
              <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">Custom Fields</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {populatedCustomFields.map((field) => {
                  const val = item.customFieldValues?.[field.id];
                  const isWide = field.type === 'textarea' || field.type === 'links' || field.type === 'checkboxes';

                  return (
                    <div
                      key={field.id}
                      className={`bg-[#F6F7F2] dark:bg-[#141E19] p-3.5 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1.5 ${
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
                          className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1.5 truncate"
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
                              className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1.5 truncate"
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
                        <p className="text-xs text-[#142018] dark:text-[#ECF2EE] whitespace-pre-wrap leading-relaxed">
                          {String(val)}
                        </p>
                      )}

                      {(field.type === 'text' || field.type === 'number' || field.type === 'date') && (
                        <span className="text-sm font-medium text-[#142018] dark:text-[#ECF2EE]">
                          {String(val)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Timestamps footer */}
          <div className="flex flex-wrap items-center justify-between text-[11px] text-[#5A665E] dark:text-[#98A89E] px-1">
            <span>Created: {formatDateTime(item.createdAt, item.timezone || timezone)}</span>
            <span>Last Updated: {formatDateTime(item.updatedAt, item.timezone || timezone)}</span>
          </div>
        </div>
      )}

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
