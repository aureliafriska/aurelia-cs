import type { TodoPresetItem } from './formSettings';

export type ContentStatus = 'draft' | 'scheduled' | 'live';

export interface ChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  isDefault: boolean;
  completedAt?: string | null;
  presetId?: string | null;
}

export interface ContentItem {
  id: string;
  ownerId: string;
  title: string;
  description?: string;
  sourceVtLink?: string;
  tiktokLink?: string;
  youtubeLink?: string;
  status: ContentStatus;
  scheduledAt?: string | null; // ISO string for portability and timezone calculation
  publishedAt?: string | null; // ISO string
  timezone: string;
  checklist: ChecklistItem[];
  alightMotionLink?: string;
  creatorLink?: string;
  category?: string;
  others?: string;
  notes?: string;
  customFieldValues?: Record<string, string | string[] | boolean | number | null>;
  // Reminder fields
  reminderEnabled?: boolean;
  reminderMinutesBefore?: number; // 0, 5, 15, 30, 60, 1440
  reminderUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ContentFormData = Omit<ContentItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface ReminderOption {
  minutes: number;
  label: string;
}

export const REMINDER_OPTIONS: ReminderOption[] = [
  { minutes: 0, label: 'At the scheduled time' },
  { minutes: 5, label: '5 minutes before' },
  { minutes: 15, label: '15 minutes before (Default)' },
  { minutes: 30, label: '30 minutes before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 1440, label: '1 day before' },
];

export const DEFAULT_REMINDER_MINUTES = 15;

export const DEFAULT_CHECKLIST_TASKS: Omit<ChecklistItem, 'id' | 'completed' | 'completedAt'>[] = [
  { label: 'Publish to TikTok', isDefault: true, presetId: 'todo-preset-1' },
  { label: 'Publish to YouTube', isDefault: true, presetId: 'todo-preset-2' },
  { label: 'Publish to Discord', isDefault: true, presetId: 'todo-preset-3' },
];

export function createDefaultChecklist(presets?: TodoPresetItem[]): ChecklistItem[] {
  if (presets) {
    return presets
      .filter((p) => p.isDefault && p.label.trim().length > 0)
      .sort((a, b) => a.order - b.order)
      .slice(0, 50)
      .map((task, idx) => ({
        id: `default-task-${task.id || idx + 1}`,
        presetId: task.id || null,
        label: task.label.trim(),
        completed: false,
        isDefault: true,
        completedAt: null,
      }));
  }

  return DEFAULT_CHECKLIST_TASKS.map((task, idx) => ({
    id: `default-task-${idx + 1}`,
    presetId: task.presetId || null,
    label: task.label,
    completed: false,
    isDefault: true,
    completedAt: null,
  }));
}
