import React, { useState, useEffect, useMemo } from 'react';
import {
  ContentFormData,
  ContentItem,
  ContentStatus,
  ChecklistItem,
  createDefaultChecklist,
  DEFAULT_REMINDER_MINUTES,
} from '../../../types/content';
import { CategoryItem } from '../../../types/files';
import { CustomFieldDefinition, CustomFieldValue } from '../../../types/customFields';
import {
  ContentFormSettings,
  BuiltInFieldKey,
  BuiltInFieldConfig,
  createDefaultFormSettings,
  getBuiltInFieldMap,
  findMatchingTodoPreset,
} from '../../../types/formSettings';
import { TextField, TextArea, Checkbox } from '../../../components/ui/Input';
import { Button } from '../../../components/ui/Buttons';
import { MediaPreview } from '../../../components/media/MediaPreview';
import { ReminderConfig } from './ReminderConfig';
import { CustomFieldsSection, CustomFieldInput } from './CustomFieldsSection';
import { toInputDateTimeValue, fromInputDateTimeValue } from '../../../lib/date';
import { useSettings } from '../../../context/SettingsContext';
import { useAuth } from '../../../context/AuthContext';
import {
  subscribeUserFiles,
  subscribeUserContent,
  subscribeUserCategories,
  subscribeUserCustomFields,
  subscribeContentFormSettings,
  createCategory,
  deleteCategory,
} from '../../../lib/firestore';
import { CreatorSuggestionInput } from '../../files/components/CreatorSuggestionInput';
import { CategoryDropdown } from '../../files/components/CategoryDropdown';
import { Plus, Trash2, FileEdit, Clock, CheckCircle2, AlertCircle, Bell } from 'lucide-react';

interface ContentFormProps {
  initialValues?: Partial<ContentItem>;
  initialDate?: string;
  onSubmit: (data: ContentFormData) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  onValidationError?: () => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
  isEditing?: boolean;
  isSubmitting: boolean;
  submitLabel?: string;
}

function isValidUrl(stringUrl: string): boolean {
  if (!stringUrl || stringUrl.trim() === '') return true;
  try {
    const url = new URL(stringUrl.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export const ContentForm: React.FC<ContentFormProps> = ({
  initialValues,
  initialDate,
  onSubmit,
  onCancel,
  onDelete,
  onDirtyChange,
  onValidationError,
  formRef,
  isEditing = false,
  isSubmitting,
  submitLabel = 'Save Content',
}) => {
  const { timezone } = useSettings();
  const { user } = useAuth();

  // Core fields
  const [title, setTitle] = useState(initialValues?.title || '');
  const [description, setDescription] = useState(initialValues?.description || '');
  const [sourceVtLink, setSourceVtLink] = useState(initialValues?.sourceVtLink || '');
  const [tiktokLink, setTiktokLink] = useState(initialValues?.tiktokLink || '');
  const [youtubeLink, setYoutubeLink] = useState(initialValues?.youtubeLink || '');
  const [status, setStatus] = useState<ContentStatus>(initialValues?.status || 'draft');

  // Dates
  const [preservedScheduledAt] = useState<string | null>(
    initialValues?.scheduledAt || initialDate || null
  );
  const [preservedPublishedAt] = useState<string | null>(initialValues?.publishedAt || null);

  const [scheduledInput, setScheduledInput] = useState<string>(() =>
    toInputDateTimeValue(initialValues?.scheduledAt || initialDate)
  );
  const [publishedInput, setPublishedInput] = useState<string>(() =>
    toInputDateTimeValue(initialValues?.publishedAt || initialValues?.scheduledAt || initialDate)
  );

  // To-Do list
  const [checklistTouched, setChecklistTouched] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() => {
    if (initialValues?.checklist) {
      return initialValues.checklist;
    }
    return createDefaultChecklist();
  });
  const [newCustomTaskLabel, setNewCustomTaskLabel] = useState('');

  // Additional fields
  const [alightMotionLink, setAlightMotionLink] = useState(initialValues?.alightMotionLink || '');
  const [creatorLink, setCreatorLink] = useState(initialValues?.creatorLink || '');
  const [others, setOthers] = useState(initialValues?.others || '');
  const [notes, setNotes] = useState(initialValues?.notes || '');

  // Reminders
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(() => {
    if (initialValues?.reminderEnabled !== undefined) {
      return initialValues.reminderEnabled;
    }
    return initialValues?.status === 'scheduled';
  });
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<number>(
    initialValues?.reminderMinutesBefore ?? DEFAULT_REMINDER_MINUTES
  );

  // Category, Form Settings & Custom Fields
  const [category, setCategory] = useState<string | undefined>(initialValues?.category);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([]);
  const [formSettings, setFormSettings] = useState<ContentFormSettings>(() =>
    createDefaultFormSettings()
  );
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, CustomFieldValue>>(
    () => initialValues?.customFieldValues || {}
  );
  const [creatorSuggestions, setCreatorSuggestions] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) return;
    const known = new Set<string>();

    const unsubFiles = subscribeUserFiles(
      user.uid,
      (files) => {
        files.forEach((f) => {
          if (f.creatorLink?.trim()) known.add(f.creatorLink.trim());
        });
        setCreatorSuggestions(Array.from(known));
      },
      () => {}
    );

    const unsubContent = subscribeUserContent(
      user.uid,
      (items) => {
        items.forEach((c) => {
          if (c.creatorLink?.trim()) known.add(c.creatorLink.trim());
        });
        setCreatorSuggestions(Array.from(known));
      },
      () => {}
    );

    const unsubCategories = subscribeUserCategories(
      user.uid,
      (cats) => setCategories(cats),
      () => {}
    );

    const unsubCustomFields = subscribeUserCustomFields(
      user.uid,
      (fields) => setCustomFields(fields),
      () => {}
    );

    const unsubFormSettings = subscribeContentFormSettings(
      user.uid,
      (settings) => {
        setFormSettings(settings);
        if (!isEditing && !initialValues?.checklist && !checklistTouched) {
          setChecklist(createDefaultChecklist(settings.todoPresets));
        }
      },
      () => {}
    );

    return () => {
      unsubFiles();
      unsubContent();
      unsubCategories();
      unsubCustomFields();
      unsubFormSettings();
    };
  }, [user, isEditing, initialValues?.checklist, checklistTouched]);

  const initialSnapshot = useMemo(() => {
    const initScheduled = toInputDateTimeValue(initialValues?.scheduledAt || initialDate);
    const initPublished = toInputDateTimeValue(
      initialValues?.publishedAt || initialValues?.scheduledAt || initialDate
    );
    const initChecklist = (initialValues?.checklist || createDefaultChecklist()).map((t) => ({
      id: t.id,
      label: t.label,
      completed: Boolean(t.completed),
    }));
    const initReminderEnabled =
      initialValues?.reminderEnabled !== undefined
        ? Boolean(initialValues.reminderEnabled)
        : initialValues?.status === 'scheduled';
    const initCustom = Object.fromEntries(
      Object.entries(initialValues?.customFieldValues || {}).sort(([a], [b]) =>
        a.localeCompare(b)
      )
    );

    return JSON.stringify({
      title: initialValues?.title || '',
      description: initialValues?.description || '',
      sourceVtLink: initialValues?.sourceVtLink || '',
      tiktokLink: initialValues?.tiktokLink || '',
      youtubeLink: initialValues?.youtubeLink || '',
      status: initialValues?.status || 'draft',
      scheduledInput: initScheduled,
      publishedInput: initPublished,
      checklist: initChecklist,
      alightMotionLink: initialValues?.alightMotionLink || '',
      creatorLink: initialValues?.creatorLink || '',
      others: initialValues?.others || '',
      notes: initialValues?.notes || '',
      category: initialValues?.category || '',
      reminderEnabled: initReminderEnabled,
      reminderMinutesBefore:
        initialValues?.reminderMinutesBefore ?? DEFAULT_REMINDER_MINUTES,
      customFieldValues: initCustom,
    });
  }, [initialValues, initialDate]);

  useEffect(() => {
    if (!onDirtyChange) return;
    const currentChecklist = checklist.map((t) => ({
      id: t.id,
      label: t.label,
      completed: Boolean(t.completed),
    }));
    const currentCustom = Object.fromEntries(
      Object.entries(customFieldValues)
        .filter(([, val]) => {
          if (val === undefined || val === null || val === '') return false;
          if (Array.isArray(val) && val.length === 0) return false;
          if (typeof val === 'boolean' && !val) return false;
          return true;
        })
        .sort(([a], [b]) => a.localeCompare(b))
    );

    const currentSnapshot = JSON.stringify({
      title,
      description,
      sourceVtLink,
      tiktokLink,
      youtubeLink,
      status,
      scheduledInput,
      publishedInput,
      checklist: currentChecklist,
      alightMotionLink,
      creatorLink,
      others,
      notes,
      category: category || '',
      reminderEnabled,
      reminderMinutesBefore,
      customFieldValues: currentCustom,
    });

    onDirtyChange(currentSnapshot !== initialSnapshot);
  }, [
    onDirtyChange,
    initialSnapshot,
    title,
    description,
    sourceVtLink,
    tiktokLink,
    youtubeLink,
    status,
    scheduledInput,
    publishedInput,
    checklist,
    alightMotionLink,
    creatorLink,
    others,
    notes,
    category,
    reminderEnabled,
    reminderMinutesBefore,
    customFieldValues,
  ]);

  const handleCreateCategory = async (name: string) => {
    if (!user) return;
    await createCategory(user.uid, name);
  };

  const handleDeleteCategory = async (catId: string, name: string) => {
    if (!user) return;
    await deleteCategory(user.uid, catId);
    if (category === name) {
      setCategory(undefined);
    }
  };

  const handleStatusChange = (newStatus: ContentStatus) => {
    if (newStatus === 'live' && status === 'scheduled' && !publishedInput && scheduledInput) {
      setPublishedInput(scheduledInput);
    }
    if (newStatus === 'scheduled' && initialValues?.reminderEnabled === undefined) {
      setReminderEnabled(true);
    }
    setStatus(newStatus);
  };

  const handleToggleTask = (taskId: string, completed: boolean) => {
    setChecklistTouched(true);
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === taskId
          ? {
              ...item,
              completed,
              completedAt: completed ? new Date().toISOString() : null,
            }
          : item
      )
    );
  };

  const handleAddCustomTask = (presetLabel?: string, isDefaultFlag = false, presetId?: string) => {
    const trimmed = (presetLabel ?? newCustomTaskLabel).trim();
    if (!trimmed) return;
    setChecklistTouched(true);
    const newTask: ChecklistItem = {
      id: `custom-task-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      ...(presetId ? { presetId } : {}),
      label: trimmed,
      completed: false,
      isDefault: isDefaultFlag,
      completedAt: null,
    };
    setChecklist((prev) => [...prev, newTask]);
    if (presetLabel === undefined) {
      setNewCustomTaskLabel('');
    }
  };

  const handleDeleteCustomTask = (taskId: string) => {
    setChecklistTouched(true);
    setChecklist((prev) => prev.filter((item) => item.id !== taskId));
  };

  const handleCustomFieldChange = (fieldId: string, value: CustomFieldValue) => {
    setCustomFieldValues((prev) => ({ ...prev, [fieldId]: value }));
    const errKey = `custom_${fieldId}`;
    if (errors[errKey]) {
      setErrors((prev) => ({ ...prev, [errKey]: '' }));
    }
  };

  const fieldMap = getBuiltInFieldMap(formSettings.builtInFields);

  const isLinkedTargetAvailable = (linkKey?: string | null): linkKey is string => {
    if (!linkKey) return false;
    if (linkKey.startsWith('custom:')) {
      const customId = linkKey.slice('custom:'.length);
      return customFields.some((cf) => cf.id === customId);
    }
    const builtIn = fieldMap[linkKey as BuiltInFieldKey];
    return Boolean(
      builtIn &&
        builtIn.visible &&
        builtIn.key !== 'title' &&
        builtIn.key !== 'status' &&
        builtIn.key !== 'todo' &&
        builtIn.key !== 'reminder' &&
        builtIn.key !== 'mediaPreview'
    );
  };

  // All field keys currently attached to at least one To-Do preset
  const linkedFieldKeys = new Set<string>();
  for (const preset of formSettings.todoPresets) {
    if (isLinkedTargetAvailable(preset.linkedFieldKey)) {
      linkedFieldKeys.add(preset.linkedFieldKey);
    }
  }

  const getLinkedFieldState = (linkKey: string) => {
    let isChecked = false;
    let requiredWhenChecked = false;
    let presetLabel = '';
    for (const task of checklist) {
      const matched = findMatchingTodoPreset(task, formSettings.todoPresets);
      if (matched?.linkedFieldKey === linkKey) {
        if (task.completed) {
          isChecked = true;
          if (!presetLabel) presetLabel = matched.label;
        }
        if (matched.linkedFieldRequired) {
          requiredWhenChecked = true;
        }
      }
    }
    return { isChecked, requiredWhenChecked, presetLabel };
  };

  const isBuiltInRequiredActive = (key: BuiltInFieldKey): { required: boolean; viaTodo?: string } => {
    if (linkedFieldKeys.has(key)) {
      const state = getLinkedFieldState(key);
      if (state.isChecked && state.requiredWhenChecked) {
        return { required: true, viaTodo: state.presetLabel };
      }
      return { required: false };
    }
    return { required: Boolean(fieldMap[key].visible && fieldMap[key].required) };
  };

  const hasSavedValueForLinkKey = (linkKey: string): boolean => {
    if (linkKey.startsWith('custom:')) {
      const val = customFieldValues[linkKey.slice('custom:'.length)];
      if (Array.isArray(val)) return val.length > 0;
      if (typeof val === 'boolean') return val;
      return val !== undefined && val !== null && String(val).trim() !== '';
    }
    switch (linkKey as BuiltInFieldKey) {
      case 'sourceVtLink':
        return Boolean(sourceVtLink.trim());
      case 'tiktokLink':
        return Boolean(tiktokLink.trim());
      case 'youtubeLink':
        return Boolean(youtubeLink.trim());
      case 'alightMotionLink':
        return Boolean(alightMotionLink.trim());
      case 'creatorLink':
        return Boolean(creatorLink.trim());
      case 'description':
        return Boolean(description.trim());
      case 'category':
        return Boolean(category);
      case 'others':
        return Boolean(others.trim());
      case 'notes':
        return Boolean(notes.trim());
      default:
        return false;
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!title.trim()) {
      newErrors.title = `${fieldMap.title.label} is required`;
    } else if (title.trim().length > 300) {
      newErrors.title = `${fieldMap.title.label} cannot exceed 300 characters`;
    }

    const descReq = isBuiltInRequiredActive('description');
    if (descReq.required && !description.trim()) {
      newErrors.description = descReq.viaTodo
        ? `${fieldMap.description.label} is required after checking "${descReq.viaTodo}"`
        : `${fieldMap.description.label} is required`;
    }

    const sourceVtReq = isBuiltInRequiredActive('sourceVtLink');
    if (sourceVtReq.required && !sourceVtLink.trim()) {
      newErrors.sourceVtLink = sourceVtReq.viaTodo
        ? `${fieldMap.sourceVtLink.label} is required after checking "${sourceVtReq.viaTodo}"`
        : `${fieldMap.sourceVtLink.label} is required`;
    } else if (sourceVtLink.trim() && !isValidUrl(sourceVtLink)) {
      newErrors.sourceVtLink = 'Enter a valid URL starting with http:// or https://';
    }

    const tiktokReq = isBuiltInRequiredActive('tiktokLink');
    if (tiktokReq.required && !tiktokLink.trim()) {
      newErrors.tiktokLink = tiktokReq.viaTodo
        ? `${fieldMap.tiktokLink.label} is required after checking "${tiktokReq.viaTodo}"`
        : `${fieldMap.tiktokLink.label} is required`;
    } else if (tiktokLink.trim() && !isValidUrl(tiktokLink)) {
      newErrors.tiktokLink = 'Enter a valid URL starting with http:// or https://';
    }

    const youtubeReq = isBuiltInRequiredActive('youtubeLink');
    if (youtubeReq.required && !youtubeLink.trim()) {
      newErrors.youtubeLink = youtubeReq.viaTodo
        ? `${fieldMap.youtubeLink.label} is required after checking "${youtubeReq.viaTodo}"`
        : `${fieldMap.youtubeLink.label} is required`;
    } else if (youtubeLink.trim() && !isValidUrl(youtubeLink)) {
      newErrors.youtubeLink = 'Enter a valid URL starting with http:// or https://';
    }

    const amReq = isBuiltInRequiredActive('alightMotionLink');
    if (amReq.required && !alightMotionLink.trim()) {
      newErrors.alightMotionLink = amReq.viaTodo
        ? `${fieldMap.alightMotionLink.label} is required after checking "${amReq.viaTodo}"`
        : `${fieldMap.alightMotionLink.label} is required`;
    } else if (alightMotionLink.trim() && !isValidUrl(alightMotionLink)) {
      newErrors.alightMotionLink = 'Enter a valid URL starting with http:// or https://';
    }

    const creatorReq = isBuiltInRequiredActive('creatorLink');
    if (creatorReq.required && !creatorLink.trim()) {
      newErrors.creatorLink = creatorReq.viaTodo
        ? `${fieldMap.creatorLink.label} is required after checking "${creatorReq.viaTodo}"`
        : `${fieldMap.creatorLink.label} is required`;
    } else if (creatorLink.trim() && !isValidUrl(creatorLink)) {
      newErrors.creatorLink = 'Enter a valid URL starting with http:// or https://';
    }

    const catReq = isBuiltInRequiredActive('category');
    if (catReq.required && !category) {
      newErrors.category = catReq.viaTodo
        ? `${fieldMap.category.label} is required after checking "${catReq.viaTodo}"`
        : `${fieldMap.category.label} is required`;
    }

    const othersReq = isBuiltInRequiredActive('others');
    if (othersReq.required && !others.trim()) {
      newErrors.others = othersReq.viaTodo
        ? `${fieldMap.others.label} is required after checking "${othersReq.viaTodo}"`
        : `${fieldMap.others.label} is required`;
    }

    const notesReq = isBuiltInRequiredActive('notes');
    if (notesReq.required && !notes.trim()) {
      newErrors.notes = notesReq.viaTodo
        ? `${fieldMap.notes.label} is required after checking "${notesReq.viaTodo}"`
        : `${fieldMap.notes.label} is required`;
    }

    if (status === 'scheduled' && !scheduledInput) {
      newErrors.scheduledAt = 'Scheduled date and time are required when status is Scheduled';
    }

    if (status === 'live' && !publishedInput) {
      newErrors.publishedAt = 'Publication date and time are required when status is Live';
    }

    // Validate Custom Fields
    for (const field of customFields) {
      const val = customFieldValues[field.id];
      const errKey = `custom_${field.id}`;
      const customLinkKey = `custom:${field.id}`;

      let isEffectiveRequired = Boolean(field.required);
      let viaTodo = '';
      if (linkedFieldKeys.has(customLinkKey)) {
        const state = getLinkedFieldState(customLinkKey);
        isEffectiveRequired = Boolean(state.isChecked && state.requiredWhenChecked);
        viaTodo = state.presetLabel;
      }

      if (isEffectiveRequired) {
        const reqSuffixMsg = viaTodo
          ? ` is required after checking "${viaTodo}"`
          : ' is required';
        if (field.type === 'checkbox') {
          if (!val) {
            newErrors[errKey] = viaTodo
              ? `${field.label} must be checked after checking "${viaTodo}"`
              : `${field.label} must be checked`;
          }
        } else if (field.type === 'links' || field.type === 'checkboxes') {
          const arr = Array.isArray(val) ? val.filter((v) => String(v).trim() !== '') : [];
          if (arr.length === 0) {
            newErrors[errKey] = `${field.label}${reqSuffixMsg}`;
          }
        } else if (val === undefined || val === null || String(val).trim() === '') {
          newErrors[errKey] = `${field.label}${reqSuffixMsg}`;
        }
      }

      if (field.type === 'link' && typeof val === 'string' && val.trim() !== '') {
        if (!isValidUrl(val)) {
          newErrors[errKey] = 'Enter a valid URL starting with http:// or https://';
        }
      }

      if (field.type === 'links' && Array.isArray(val)) {
        const hasInvalid = val.some((linkItem) => linkItem.trim() !== '' && !isValidUrl(linkItem));
        if (hasInvalid) {
          newErrors[errKey] = 'All URLs must start with http:// or https://';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      onValidationError?.();
      return;
    }
    if (isSubmitting) return;

    let finalScheduledAt: string | null = null;
    let finalPublishedAt: string | null = null;

    if (status === 'draft') {
      finalScheduledAt = scheduledInput ? fromInputDateTimeValue(scheduledInput) : preservedScheduledAt;
      finalPublishedAt = publishedInput ? fromInputDateTimeValue(publishedInput) : preservedPublishedAt;
    } else if (status === 'scheduled') {
      finalScheduledAt = fromInputDateTimeValue(scheduledInput);
      finalPublishedAt = null;
    } else if (status === 'live') {
      finalPublishedAt = fromInputDateTimeValue(publishedInput);
      finalScheduledAt = scheduledInput ? fromInputDateTimeValue(scheduledInput) : null;
    }

    const isScheduled = status === 'scheduled';
    const finalReminderEnabled = isScheduled ? reminderEnabled : false;

    // Clean customFieldValues before saving
    const cleanedCustomValues: Record<string, string | string[] | boolean | number | null> = {};
    for (const field of customFields) {
      const raw = customFieldValues[field.id];
      if (raw === undefined || raw === null) continue;
      if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (trimmed !== '') {
          cleanedCustomValues[field.id] =
            field.type === 'number' && !isNaN(Number(trimmed)) ? Number(trimmed) : trimmed;
        }
      } else if (Array.isArray(raw)) {
        const cleanedArr = raw.map((s) => s.trim()).filter(Boolean);
        if (cleanedArr.length > 0) {
          cleanedCustomValues[field.id] = cleanedArr;
        }
      } else if (typeof raw === 'boolean') {
        if (raw) cleanedCustomValues[field.id] = true;
      } else if (typeof raw === 'number' && !isNaN(raw)) {
        cleanedCustomValues[field.id] = raw;
      }
    }

    const payload: ContentFormData = {
      title: title.trim(),
      status,
      timezone: timezone || 'Asia/Jakarta',
      checklist,
      scheduledAt: finalScheduledAt || null,
      publishedAt: finalPublishedAt || null,
      reminderEnabled: finalReminderEnabled,
      reminderMinutesBefore: isScheduled ? reminderMinutesBefore : DEFAULT_REMINDER_MINUTES,
      reminderUpdatedAt: new Date().toISOString(),
      customFieldValues: cleanedCustomValues,
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(sourceVtLink.trim() ? { sourceVtLink: sourceVtLink.trim() } : {}),
      ...(tiktokLink.trim() ? { tiktokLink: tiktokLink.trim() } : {}),
      ...(youtubeLink.trim() ? { youtubeLink: youtubeLink.trim() } : {}),
      ...(alightMotionLink.trim() ? { alightMotionLink: alightMotionLink.trim() } : {}),
      ...(creatorLink.trim() ? { creatorLink: creatorLink.trim() } : {}),
      ...(category ? { category } : {}),
      ...(others.trim() ? { others: others.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    await onSubmit(payload);
  };

  const statusOptions: { value: ContentStatus; label: string; icon: React.ReactNode }[] = [
    { value: 'draft', label: 'Draft', icon: <FileEdit className="w-3.5 h-3.5" /> },
    { value: 'scheduled', label: 'Scheduled', icon: <Clock className="w-3.5 h-3.5" /> },
    { value: 'live', label: 'Live', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  ];

  const infoFields = [...formSettings.builtInFields]
    .filter(
      (f) =>
        f.section === 'info' &&
        f.visible &&
        f.key !== 'mediaPreview' &&
        !linkedFieldKeys.has(f.key)
    )
    .sort((a, b) => a.order - b.order);

  // Fields placed in the 'todo' section that aren't linked to a specific To-Do checkbox
  const unlinkedTodoSectionFields = [...formSettings.builtInFields]
    .filter(
      (f) =>
        f.section === 'todo' &&
        f.visible &&
        f.key !== 'todo' &&
        f.key !== 'mediaPreview' &&
        !linkedFieldKeys.has(f.key)
    )
    .sort((a, b) => a.order - b.order);

  const additionalFields = [...formSettings.builtInFields]
    .filter((f) => f.section === 'additional' && f.visible && !linkedFieldKeys.has(f.key))
    .sort((a, b) => a.order - b.order);

  const unlinkedCustomFields = customFields.filter(
    (f) => !linkedFieldKeys.has(`custom:${f.id}`)
  );

  const renderBuiltInField = (
    fieldCfg: BuiltInFieldConfig,
    requiredOverride?: boolean
  ) => {
    const isRequired = requiredOverride !== undefined ? requiredOverride : fieldCfg.required;
    const reqSuffix = isRequired ? ' *' : '';

    switch (fieldCfg.key) {
      case 'title':
        return (
          <TextField
            key="title"
            label={`${fieldCfg.label} *`}
            placeholder={fieldCfg.placeholder || 'e.g. 5 Tips for Faster CapCut Editing'}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            maxLength={300}
            helperText={fieldCfg.helperText}
            error={errors.title}
            autoFocus={!initialValues?.title}
          />
        );
      case 'description':
        return (
          <TextArea
            key="description"
            label={`${fieldCfg.label}${reqSuffix}`}
            placeholder={fieldCfg.placeholder || 'Brief summary, video hook, script notes, or caption...'}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
            }}
            helperText={fieldCfg.helperText}
            error={errors.description}
            rows={3}
          />
        );
      case 'sourceVtLink':
        return (
          <TextField
            key="sourceVtLink"
            label={`${fieldCfg.label}${reqSuffix}`}
            type="url"
            placeholder={fieldCfg.placeholder || 'https://vt.tiktok.com/...'}
            value={sourceVtLink}
            onChange={(e) => {
              setSourceVtLink(e.target.value);
              if (errors.sourceVtLink) setErrors((prev) => ({ ...prev, sourceVtLink: '' }));
            }}
            helperText={fieldCfg.helperText}
            error={errors.sourceVtLink}
          />
        );
      case 'tiktokLink':
        return (
          <TextField
            key="tiktokLink"
            label={`${fieldCfg.label}${reqSuffix}`}
            type="url"
            placeholder={fieldCfg.placeholder || 'https://www.tiktok.com/@user/video/...'}
            value={tiktokLink}
            onChange={(e) => {
              setTiktokLink(e.target.value);
              if (errors.tiktokLink) setErrors((prev) => ({ ...prev, tiktokLink: '' }));
            }}
            helperText={fieldCfg.helperText}
            error={errors.tiktokLink}
          />
        );
      case 'youtubeLink':
        return (
          <TextField
            key="youtubeLink"
            label={`${fieldCfg.label}${reqSuffix}`}
            type="url"
            placeholder={fieldCfg.placeholder || 'https://www.youtube.com/watch?v=...'}
            value={youtubeLink}
            onChange={(e) => {
              setYoutubeLink(e.target.value);
              if (errors.youtubeLink) setErrors((prev) => ({ ...prev, youtubeLink: '' }));
            }}
            helperText={fieldCfg.helperText}
            error={errors.youtubeLink}
          />
        );
      case 'mediaPreview':
        return (
          <div key="mediaPreview" className="flex flex-col gap-1.5 pt-1">
            <span className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
              {fieldCfg.label}
            </span>
            <MediaPreview tiktokLink={tiktokLink} youtubeLink={youtubeLink} size="form" />
          </div>
        );
      case 'alightMotionLink':
        return (
          <TextField
            key="alightMotionLink"
            label={`${fieldCfg.label}${reqSuffix}`}
            type="url"
            placeholder={fieldCfg.placeholder || 'https://alight.link/...'}
            value={alightMotionLink}
            onChange={(e) => {
              setAlightMotionLink(e.target.value);
              if (errors.alightMotionLink) setErrors((prev) => ({ ...prev, alightMotionLink: '' }));
            }}
            error={errors.alightMotionLink}
            helperText={fieldCfg.helperText}
          />
        );
      case 'creatorLink':
        return (
          <CreatorSuggestionInput
            key="creatorLink"
            label={fieldCfg.label}
            required={isRequired}
            helperText={fieldCfg.helperText}
            value={creatorLink}
            onChange={(val) => {
              setCreatorLink(val);
              if (errors.creatorLink) setErrors((prev) => ({ ...prev, creatorLink: '' }));
            }}
            suggestions={creatorSuggestions}
            error={errors.creatorLink}
            placeholder={fieldCfg.placeholder || 'https://tiktok.com/@creator or https://youtube.com/@creator'}
          />
        );
      case 'category':
        return (
          <CategoryDropdown
            key="category"
            label={fieldCfg.label}
            required={isRequired}
            helperText={fieldCfg.helperText}
            value={category}
            onChange={(val) => {
              setCategory(val);
              if (errors.category) setErrors((prev) => ({ ...prev, category: '' }));
            }}
            availableCategories={categories}
            onCreateCategory={handleCreateCategory}
            onDeleteCategory={handleDeleteCategory}
            error={errors.category}
          />
        );
      case 'others':
        return (
          <TextArea
            key="others"
            label={`${fieldCfg.label}${reqSuffix}`}
            placeholder={fieldCfg.placeholder || 'Additional URLs, asset folders, audio links, or references (one per line)...'}
            value={others}
            onChange={(e) => {
              setOthers(e.target.value);
              if (errors.others) setErrors((prev) => ({ ...prev, others: '' }));
            }}
            helperText={fieldCfg.helperText}
            error={errors.others}
            rows={3}
          />
        );
      case 'notes':
        return (
          <TextArea
            key="notes"
            label={`${fieldCfg.label}${reqSuffix}`}
            placeholder={fieldCfg.placeholder || 'Production details, tags to use, sound choices, task reminders...'}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (errors.notes) setErrors((prev) => ({ ...prev, notes: '' }));
            }}
            helperText={fieldCfg.helperText}
            error={errors.notes}
            rows={4}
          />
        );
      default:
        return null;
    }
  };

  const renderLinkedFieldForKey = (linkKey: string, requiredWhenChecked?: boolean) => {
    if (linkKey.startsWith('custom:')) {
      const customId = linkKey.slice('custom:'.length);
      const cf = customFields.find((f) => f.id === customId);
      if (!cf) return null;
      return (
        <CustomFieldInput
          field={cf}
          value={customFieldValues[cf.id]}
          onChange={handleCustomFieldChange}
          error={errors[`custom_${cf.id}`]}
          requiredOverride={Boolean(requiredWhenChecked)}
        />
      );
    }

    const builtInCfg = fieldMap[linkKey as BuiltInFieldKey];
    if (!builtInCfg || !builtInCfg.visible) return null;
    return renderBuiltInField(builtInCfg, Boolean(requiredWhenChecked));
  };

  const quickAddTodoPresets = formSettings.todoPresets.filter(
    (preset) =>
      !checklist.some(
        (task) => task.label.trim().toLowerCase() === preset.label.trim().toLowerCase()
      )
  );

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-5 max-w-2xl mx-auto w-full">
      {errors.general && (
        <div className="p-3.5 rounded-xl bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errors.general}</span>
        </div>
      )}

      {/* SECTION A: Content Information */}
      <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 md:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
          A. Content Information
        </h2>

        {infoFields.map((fieldCfg) => renderBuiltInField(fieldCfg))}
      </section>

      {/* SECTION B: Publication Status */}
      <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 md:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
          B. {fieldMap.status.label}
        </h2>

        <div className="flex flex-row items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA] shrink-0">
            Status *
          </label>
          <div className="inline-flex items-center bg-[#F1F3EC] dark:bg-[#141E19] p-0.5 sm:p-1 rounded-lg border border-[#E2E5DC] dark:border-[#28362D] shrink-0">
            {statusOptions.map((opt) => {
              const isSelected = opt.value === status;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleStatusChange(opt.value)}
                  className={`flex items-center gap-1 sm:gap-1.5 py-1.5 px-2 sm:px-3 rounded-md text-[11px] sm:text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#19422D] text-white dark:bg-[#2B6E4B] shadow-xs font-semibold'
                      : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
                  }`}
                >
                  <span className="hidden min-[380px]:inline-flex">{opt.icon}</span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {status === 'scheduled' && (
          <div className="flex flex-col gap-3 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C] animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                  Scheduled Date & Time *
                </label>
                <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  Timezone: {timezone}
                </span>
              </div>
              <div className="flex flex-col items-start sm:items-end">
                <input
                  type="datetime-local"
                  value={scheduledInput}
                  onChange={(e) => {
                    setScheduledInput(e.target.value);
                    if (errors.scheduledAt) setErrors((prev) => ({ ...prev, scheduledAt: '' }));
                  }}
                  className="w-full sm:w-auto bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] transition-colors cursor-pointer"
                />
                {errors.scheduledAt && (
                  <span className="text-xs text-[#C62828] dark:text-[#F87171] mt-1">
                    {errors.scheduledAt}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {status === 'live' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C] animate-in fade-in duration-200">
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                Actual Publication Date & Time *
              </label>
              <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                Timezone: {timezone}
              </span>
            </div>
            <div className="flex flex-col items-start sm:items-end">
              <input
                type="datetime-local"
                value={publishedInput}
                onChange={(e) => {
                  setPublishedInput(e.target.value);
                  if (errors.publishedAt) setErrors((prev) => ({ ...prev, publishedAt: '' }));
                }}
                className="w-full sm:w-auto bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] transition-colors cursor-pointer"
              />
              {errors.publishedAt && (
                <span className="text-xs text-[#C62828] dark:text-[#F87171] mt-1">
                  {errors.publishedAt}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* SECTION C: To-Do */}
      {fieldMap.todo.visible && (
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 md:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
              C. {fieldMap.todo.label || 'To-Do'}
            </h2>
            <span className="text-xs text-[#5A665E] dark:text-[#98A89E] tabular-nums">
              {checklist.filter((c) => c.completed).length} of {checklist.length} completed
            </span>
          </div>

          {fieldMap.todo.helperText && (
            <p className="text-xs text-[#5A665E] dark:text-[#98A89E] -mt-2">
              {fieldMap.todo.helperText}
            </p>
          )}

          {checklist.length > 0 && (
            <div className="flex flex-col divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
              {checklist.map((item) => {
                const matchedPreset = findMatchingTodoPreset(item, formSettings.todoPresets);
                const linkKey = matchedPreset?.linkedFieldKey;
                const hasLinkedField = Boolean(linkKey && isLinkedTargetAvailable(linkKey));
                const showSavedHint =
                  hasLinkedField && linkKey && !item.completed && hasSavedValueForLinkKey(linkKey);

                return (
                  <div key={item.id} className="py-2.5 flex flex-col">
                    <div className="flex items-center justify-between gap-2 group">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <Checkbox
                          id={`task-${item.id}`}
                          checked={item.completed}
                          onChange={(checked) => handleToggleTask(item.id, checked)}
                          label={<span>{item.label}</span>}
                        />
                        {showSavedHint && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] shrink-0">
                            Saved
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteCustomTask(item.id)}
                        className="text-[#5A665E] hover:text-[#C62828] dark:text-[#98A89E] dark:hover:text-[#F87171] p-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Remove To-Do item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {hasLinkedField && linkKey && item.completed && (
                      <div className="ml-6 sm:ml-7 mt-2.5 mb-1 pl-3.5 border-l-2 border-[#19422D]/30 dark:border-[#6EE7A8]/35 animate-in fade-in duration-150">
                        {renderLinkedFieldForKey(linkKey, matchedPreset?.linkedFieldRequired)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {unlinkedTodoSectionFields.length > 0 && (
            <div className="flex flex-col gap-3.5 pt-2 border-t border-[#ECEEE7] dark:border-[#26362C]">
              {unlinkedTodoSectionFields.map((fieldCfg) => renderBuiltInField(fieldCfg))}
            </div>
          )}

          {fieldMap.mediaPreview.visible && (tiktokLink.trim() || youtubeLink.trim()) && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-[#ECEEE7] dark:border-[#26362C]">
              <span className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                {fieldMap.mediaPreview.label}
              </span>
              <MediaPreview tiktokLink={tiktokLink} youtubeLink={youtubeLink} size="form" />
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              placeholder="Add To-Do item (e.g., Update link in bio)..."
              value={newCustomTaskLabel}
              onChange={(e) => setNewCustomTaskLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomTask();
                }
              }}
              className="flex-1 bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] transition-colors"
            />
            <Button
              type="button"
              variant="tonal"
              size="md"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => handleAddCustomTask()}
              disabled={!newCustomTaskLabel.trim()}
            >
              Add
            </Button>
          </div>

          {quickAddTodoPresets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] mr-1">
                Quick add:
              </span>
              {quickAddTodoPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleAddCustomTask(preset.label, preset.isDefault, preset.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#F6F7F2] dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#E9F1E5] dark:hover:bg-[#1D3E2C] transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION D: Additional */}
      {additionalFields.length > 0 && (
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 md:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
            {fieldMap.todo.visible ? 'D' : 'C'}. Additional
          </h2>

          {additionalFields.map((fieldCfg) => renderBuiltInField(fieldCfg))}
        </section>
      )}

      {/* Dynamic Custom Fields Section */}
      <CustomFieldsSection
        fields={unlinkedCustomFields}
        values={customFieldValues}
        onChange={handleCustomFieldChange}
        errors={errors}
      />

      {/* VERY BOTTOM: Publishing Reminder */}
      {fieldMap.reminder.visible && (
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 md:p-6 border-2 border-[#CED4C6] dark:border-[#33463B] shadow-xs flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  status === 'scheduled' && reminderEnabled
                    ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                    : 'bg-[#F1F3EC] text-[#5A665E] dark:bg-[#1E2C24] dark:text-[#98A89E]'
                }`}
              >
                <Bell className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
                  {fieldMap.reminder.label}
                </h2>
                <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  {status === 'scheduled'
                    ? 'Notifications before publication time'
                    : 'Reminders are active for scheduled content'}
                </span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer select-none">
              <input
                type="checkbox"
                checked={status === 'scheduled' && reminderEnabled}
                onChange={(e) => {
                  if (e.target.checked) {
                    if (status !== 'scheduled') {
                      handleStatusChange('scheduled');
                    }
                    setReminderEnabled(true);
                  } else {
                    setReminderEnabled(false);
                  }
                }}
                className="sr-only peer"
              />
              <div className="w-10 h-5.5 bg-[#D4D9CD] dark:bg-[#2B3B31] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-4.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-[#19422D] dark:peer-checked:bg-[#2B6E4B]"></div>
            </label>
          </div>

          {status === 'scheduled' ? (
            <ReminderConfig
              scheduledAt={scheduledInput ? fromInputDateTimeValue(scheduledInput) : preservedScheduledAt}
              reminderEnabled={reminderEnabled}
              onReminderEnabledChange={setReminderEnabled}
              reminderMinutesBefore={reminderMinutesBefore}
              onReminderMinutesChange={setReminderMinutesBefore}
              timezone={timezone}
              hideHeaderSwitch={true}
            />
          ) : (
            <div className="p-3.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#5A665E] dark:text-[#98A89E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />
                <span>
                  Reminders are available for <strong className="text-[#142018] dark:text-[#ECF2EE]">Scheduled</strong> content. Switch status to Scheduled to configure reminders.
                </span>
              </div>
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={() => {
                  handleStatusChange('scheduled');
                  setReminderEnabled(true);
                }}
              >
                Schedule & Remind
              </Button>
            </div>
          )}
        </section>
      )}

      {/* Form Action Buttons (non-sticky, clean canvas background) */}
      <div className="pt-1 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isEditing && onDelete && (
            <Button
              type="button"
              variant="danger"
              size="md"
              disabled={isSubmitting}
              onClick={onDelete}
              icon={<Trash2 className="w-4 h-4" />}
            >
              Delete
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outlined"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" variant="filled" loading={isSubmitting}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
};
