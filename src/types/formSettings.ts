export type BuiltInFieldKey =
  | 'title'
  | 'description'
  | 'tiktokLink'
  | 'youtubeLink'
  | 'mediaPreview'
  | 'status'
  | 'reminder'
  | 'todo'
  | 'alightMotionLink'
  | 'creatorLink'
  | 'category'
  | 'others'
  | 'notes';

export type BuiltInFieldSection = 'info' | 'schedule' | 'todo' | 'additional';

export interface BuiltInFieldConfig {
  key: BuiltInFieldKey;
  label: string;
  section: BuiltInFieldSection;
  visible: boolean;
  required: boolean;
  showInList: boolean;
  placeholder?: string;
  helperText?: string;
  order: number;
}

export interface TodoPresetItem {
  id: string;
  label: string;
  isDefault: boolean;
  order: number;
}

export const FORM_SETTINGS_SCHEMA_VERSION = 2;

export interface ContentFormSettings {
  id: string;
  ownerId: string;
  schemaVersion?: number;
  builtInFields: BuiltInFieldConfig[];
  todoPresets: TodoPresetItem[];
  updatedAt: string;
}

export const LOCKED_VISIBLE_FIELDS: BuiltInFieldKey[] = ['title', 'status'];
export const LOCKED_REQUIRED_FIELDS: BuiltInFieldKey[] = ['title', 'status'];
export const SUPPORTS_PLACEHOLDER_FIELDS: BuiltInFieldKey[] = [
  'title',
  'description',
  'alightMotionLink',
  'creatorLink',
  'tiktokLink',
  'youtubeLink',
  'others',
  'notes',
];
export const SUPPORTS_REQUIRED_FIELDS: BuiltInFieldKey[] = [
  'description',
  'alightMotionLink',
  'creatorLink',
  'tiktokLink',
  'youtubeLink',
  'category',
  'others',
  'notes',
];
export const SUPPORTS_LIST_TOGGLE_FIELDS: BuiltInFieldKey[] = [
  'description',
  'alightMotionLink',
  'creatorLink',
  'tiktokLink',
  'youtubeLink',
  'category',
  'others',
  'notes',
];

export const DEFAULT_BUILT_IN_FIELDS: BuiltInFieldConfig[] = [
  {
    key: 'title',
    label: 'Title',
    section: 'info',
    visible: true,
    required: true,
    showInList: true,
    placeholder: 'e.g. 5 Tips for Faster CapCut Editing',
    order: 0,
  },
  {
    key: 'description',
    label: 'Description',
    section: 'info',
    visible: true,
    required: false,
    showInList: true,
    placeholder: 'Brief summary, video hook, script notes, or caption...',
    order: 1,
  },
  {
    key: 'alightMotionLink',
    label: 'Alight Motion Link',
    section: 'info',
    visible: true,
    required: false,
    showInList: false,
    placeholder: 'https://alight.link/...',
    helperText: 'Link to project preset, XML, or template',
    order: 2,
  },
  {
    key: 'creatorLink',
    label: 'Creator / Collaborator',
    section: 'info',
    visible: true,
    required: false,
    showInList: false,
    placeholder: 'https://tiktok.com/@creator or https://youtube.com/@creator',
    order: 3,
  },
  {
    key: 'tiktokLink',
    label: 'TikTok Share Link',
    section: 'info',
    visible: true,
    required: false,
    showInList: false,
    placeholder: 'https://www.tiktok.com/@user/video/...',
    order: 4,
  },
  {
    key: 'youtubeLink',
    label: 'YouTube Link',
    section: 'info',
    visible: true,
    required: false,
    showInList: false,
    placeholder: 'https://www.youtube.com/watch?v=...',
    order: 5,
  },
  {
    key: 'mediaPreview',
    label: 'Live Media Preview',
    section: 'info',
    visible: true,
    required: false,
    showInList: false,
    order: 6,
  },
  {
    key: 'status',
    label: 'Publication Status',
    section: 'schedule',
    visible: true,
    required: true,
    showInList: true,
    order: 7,
  },
  {
    key: 'reminder',
    label: 'Publishing Reminder',
    section: 'schedule',
    visible: true,
    required: false,
    showInList: false,
    order: 8,
  },
  {
    key: 'todo',
    label: 'To-Do',
    section: 'todo',
    visible: true,
    required: false,
    showInList: true,
    helperText: 'Track tasks for this content. Default items can be configured in Form Settings.',
    order: 9,
  },
  {
    key: 'category',
    label: 'Category',
    section: 'additional',
    visible: true,
    required: false,
    showInList: true,
    order: 10,
  },
  {
    key: 'others',
    label: 'Others',
    section: 'additional',
    visible: true,
    required: false,
    showInList: false,
    placeholder: 'Additional URLs, asset folders, audio links, or references (one per line)...',
    order: 11,
  },
  {
    key: 'notes',
    label: 'Notes & Reminders',
    section: 'additional',
    visible: true,
    required: false,
    showInList: false,
    placeholder: 'Production details, tags to use, sound choices, task reminders...',
    order: 12,
  },
];

export const DEFAULT_TODO_PRESETS: TodoPresetItem[] = [
  { id: 'todo-preset-1', label: 'Publish to TikTok', isDefault: true, order: 0 },
  { id: 'todo-preset-2', label: 'Publish to YouTube', isDefault: true, order: 1 },
  { id: 'todo-preset-3', label: 'Publish to Discord', isDefault: true, order: 2 },
];

export function createDefaultFormSettings(ownerId = ''): ContentFormSettings {
  return {
    id: 'content',
    ownerId,
    schemaVersion: FORM_SETTINGS_SCHEMA_VERSION,
    builtInFields: DEFAULT_BUILT_IN_FIELDS.map((f) => ({ ...f })),
    todoPresets: DEFAULT_TODO_PRESETS.map((t) => ({ ...t })),
    updatedAt: new Date().toISOString(),
  };
}

export function mergeWithDefaultFormSettings(
  saved: Partial<ContentFormSettings> | null | undefined,
  ownerId = ''
): ContentFormSettings {
  const defaults = createDefaultFormSettings(ownerId);
  if (!saved) return defaults;

  const isLegacyV1 = !saved.schemaVersion || saved.schemaVersion < FORM_SETTINGS_SCHEMA_VERSION;

  const savedMap = new Map<BuiltInFieldKey, BuiltInFieldConfig>();
  if (Array.isArray(saved.builtInFields)) {
    for (const item of saved.builtInFields) {
      if (item && item.key) {
        savedMap.set(item.key, item);
      }
    }
  }

  const mergedFields: BuiltInFieldConfig[] = DEFAULT_BUILT_IN_FIELDS.map((def) => {
    const override = savedMap.get(def.key);
    if (!override) return { ...def };
    const isLockedVis = LOCKED_VISIBLE_FIELDS.includes(def.key);
    const isLockedReq = LOCKED_REQUIRED_FIELDS.includes(def.key);

    let resolvedLabel =
      typeof override.label === 'string' && override.label.trim() ? override.label.trim() : def.label;
    if (isLegacyV1 && def.key === 'tiktokLink' && resolvedLabel === 'TikTok Link') {
      resolvedLabel = def.label;
    }

    const resolvedOrder = isLegacyV1
      ? def.order
      : typeof override.order === 'number'
      ? override.order
      : def.order;

    return {
      ...def,
      label: resolvedLabel,
      visible: isLockedVis ? true : override.visible !== undefined ? Boolean(override.visible) : def.visible,
      required: isLockedReq ? true : override.required !== undefined ? Boolean(override.required) : def.required,
      showInList: override.showInList !== undefined ? Boolean(override.showInList) : def.showInList,
      placeholder: override.placeholder !== undefined ? override.placeholder : def.placeholder,
      helperText: override.helperText !== undefined ? override.helperText : def.helperText,
      order: resolvedOrder,
    };
  }).sort((a, b) => a.order - b.order);

  const mergedTodos: TodoPresetItem[] = Array.isArray(saved.todoPresets)
    ? saved.todoPresets
        .filter((t) => t && typeof t.label === 'string' && t.label.trim().length > 0)
        .map((t, idx) => ({
          id: t.id || `todo-preset-${idx + 1}`,
          label: t.label.trim().slice(0, 200),
          isDefault: Boolean(t.isDefault),
          order: typeof t.order === 'number' ? t.order : idx,
        }))
        .sort((a, b) => a.order - b.order)
    : defaults.todoPresets;

  return {
    id: saved.id || 'content',
    ownerId: saved.ownerId || ownerId,
    schemaVersion: FORM_SETTINGS_SCHEMA_VERSION,
    builtInFields: mergedFields,
    todoPresets: mergedTodos,
    updatedAt: saved.updatedAt || defaults.updatedAt,
  };
}

export function getBuiltInFieldMap(
  fields: BuiltInFieldConfig[]
): Record<BuiltInFieldKey, BuiltInFieldConfig> {
  const map = {} as Record<BuiltInFieldKey, BuiltInFieldConfig>;
  for (const def of DEFAULT_BUILT_IN_FIELDS) {
    map[def.key] = { ...def };
  }
  for (const field of fields) {
    map[field.key] = field;
  }
  return map;
}
