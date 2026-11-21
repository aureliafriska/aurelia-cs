import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Plus,
  Edit2,
  Trash2,
  ArrowLeft,
  GripVertical,
  Eye,
  EyeOff,
  RotateCcw,
  Type,
  AlignLeft,
  Link2,
  ListChecks,
  ChevronDownSquare,
  CircleDot,
  CheckSquare,
  Hash,
  Calendar,
  SlidersHorizontal,
  AlertCircle,
  CheckCircle2,
  ListTodo,
  Tag,
  Check,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  subscribeUserCustomFields,
  createCustomField,
  updateCustomField,
  deleteCustomField,
  subscribeContentFormSettings,
  saveContentFormSettings,
  subscribeUserCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
} from '../../../lib/firestore';
import {
  CustomFieldDefinition,
  CustomFieldFormData,
  CustomFieldType,
  CUSTOM_FIELD_TYPES,
  getCustomFieldTypeMeta,
} from '../../../types/customFields';
import {
  BuiltInFieldConfig,
  BuiltInFieldSection,
  TodoPresetItem,
  ContentFormSettings,
  createDefaultFormSettings,
  DEFAULT_BUILT_IN_FIELDS,
  DEFAULT_TODO_PRESETS,
  LOCKED_VISIBLE_FIELDS,
  LOCKED_REQUIRED_FIELDS,
  SUPPORTS_PLACEHOLDER_FIELDS,
  SUPPORTS_REQUIRED_FIELDS,
  SUPPORTS_LIST_TOGGLE_FIELDS,
  TODO_LINKABLE_BUILT_IN_KEYS,
} from '../../../types/formSettings';
import { CategoryItem, CATEGORY_COLORS, getCategoryBadgeStyle } from '../../../types/files';
import { useGripReorder } from '../../../hooks/useGripReorder';
import { Button, FloatingActionButton } from '../../../components/ui/Buttons';

function getFieldIcon(type: CustomFieldType) {
  switch (type) {
    case 'text':
      return <Type className="w-4 h-4" />;
    case 'textarea':
      return <AlignLeft className="w-4 h-4" />;
    case 'link':
      return <Link2 className="w-4 h-4" />;
    case 'links':
      return <ListChecks className="w-4 h-4" />;
    case 'select':
      return <ChevronDownSquare className="w-4 h-4" />;
    case 'radio':
      return <CircleDot className="w-4 h-4" />;
    case 'checkbox':
      return <CheckSquare className="w-4 h-4" />;
    case 'checkboxes':
      return <ListChecks className="w-4 h-4" />;
    case 'number':
      return <Hash className="w-4 h-4" />;
    case 'date':
      return <Calendar className="w-4 h-4" />;
    default:
      return <Type className="w-4 h-4" />;
  }
}

function getSectionName(section: BuiltInFieldSection): string {
  switch (section) {
    case 'info':
      return 'Content Info';
    case 'schedule':
      return 'Status & Schedule';
    case 'todo':
      return 'To-Do';
    case 'additional':
      return 'Additional';
    case 'reminder':
      return 'Publishing Reminder';
  }
}

interface SectionBuiltInListProps {
  section: BuiltInFieldSection;
  fields: BuiltInFieldConfig[];
  linkedTodoMap: Map<string, TodoPresetItem>;
  isSaving: boolean;
  onReorderSection: (section: BuiltInFieldSection, reordered: BuiltInFieldConfig[]) => Promise<void>;
  onToggleVisible: (field: BuiltInFieldConfig) => void;
  onEdit: (field: BuiltInFieldConfig) => void;
}

const SectionBuiltInList: React.FC<SectionBuiltInListProps> = ({
  section,
  fields,
  linkedTodoMap,
  isSaving,
  onReorderSection,
  onToggleVisible,
  onEdit,
}) => {
  const canReorder = fields.length > 1;
  const { orderedItems, draggingId, getGripProps, getRowProps } = useGripReorder({
    groupKey: `builtin-${section}`,
    items: fields,
    getId: (f) => f.key,
    onCommit: (reordered) => onReorderSection(section, reordered),
    disabled: isSaving || !canReorder,
  });

  return (
    <div>
      <div className="px-4 sm:px-5 py-2 bg-[#F6F7F2] dark:bg-[#141E19] border-y border-[#ECEEE7] dark:border-[#26362C] first:border-t-0 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E]">
          {getSectionName(section)}
        </span>
        {canReorder && (
          <span className="text-[11px] text-[#8A968E] dark:text-[#6B7C71] sm:hidden">
            Long-tap to reorder
          </span>
        )}
      </div>

      <div className="divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
        {orderedItems.map((field) => {
          const isLockedVis = LOCKED_VISIBLE_FIELDS.includes(field.key);
          const isDragged = draggingId === field.key;
          const linkedTodo = linkedTodoMap.get(field.key);

          const metaParts: { text: string; tone?: 'danger' | 'accent' | 'default' }[] = [];
          if (linkedTodo) {
            metaParts.push({
              text: `When "${linkedTodo.label}" checked`,
              tone: 'accent',
            });
            metaParts.push({
              text: linkedTodo.linkedFieldRequired ? 'Required after check' : 'Optional after check',
              tone: linkedTodo.linkedFieldRequired ? 'danger' : 'default',
            });
          } else if (field.required) {
            metaParts.push({ text: 'Required', tone: 'danger' });
          }
          if (field.showInList && SUPPORTS_LIST_TOGGLE_FIELDS.includes(field.key)) {
            metaParts.push({ text: 'Shown in list', tone: 'accent' });
          }
          if (!field.visible) metaParts.push({ text: 'Hidden', tone: 'default' });

          return (
            <div
              key={field.key}
              {...getRowProps(field.key)}
              className={`px-3 sm:px-5 py-3.5 flex items-center justify-between gap-2.5 transition-all select-none ${
                isDragged
                  ? 'bg-[#EEF5EC] dark:bg-[#1E3328] ring-2 ring-[#19422D] dark:ring-[#6EE7A8] shadow-md relative z-10'
                  : field.visible
                  ? 'bg-white dark:bg-[#17221C] hover:bg-[#F9FAF6] dark:hover:bg-[#1C2921]'
                  : 'bg-[#F8F9F5] dark:bg-[#131C17] opacity-70'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  {...(canReorder ? getGripProps(field.key) : {})}
                  className={`p-1.5 -ml-1 rounded-lg shrink-0 touch-none ${
                    canReorder
                      ? 'text-[#8A968E] hover:text-[#142018] dark:text-[#6B7C71] dark:hover:text-[#ECF2EE] cursor-grab active:cursor-grabbing'
                      : 'text-[#D0D5C8] dark:text-[#2B3B31] cursor-default'
                  }`}
                  title={canReorder ? 'Drag or long-press to reorder' : 'Single field in section'}
                  aria-label={canReorder ? `Reorder ${field.label}` : undefined}
                >
                  <GripVertical className="w-4 h-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE] truncate">
                      {field.label}
                    </span>
                  </div>
                  {metaParts.length > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5 flex-wrap">
                      {metaParts.map((part, i) => (
                        <React.Fragment key={`${part.text}-${i}`}>
                          {i > 0 && <span aria-hidden="true">·</span>}
                          <span
                            className={
                              part.tone === 'danger'
                                ? 'text-[#C62828] dark:text-[#F87171] font-medium'
                                : part.tone === 'accent'
                                ? 'text-[#19422D] dark:text-[#6EE7A8] font-medium'
                                : ''
                            }
                          >
                            {part.text}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isLockedVis || isSaving}
                  onClick={() => onToggleVisible(field)}
                  title={
                    isLockedVis
                      ? 'Core field is always visible'
                      : field.visible
                      ? 'Hide field from form'
                      : 'Show field in form'
                  }
                  className={`p-1.5 rounded-lg border transition-colors ${
                    isLockedVis
                      ? 'border-transparent text-[#8A968E] dark:text-[#6B7C71] cursor-not-allowed opacity-50'
                      : field.visible
                      ? 'border-[#DCE0D5] dark:border-[#2B3B31] text-[#19422D] dark:text-[#6EE7A8] hover:bg-[#E9F1E5] dark:hover:bg-[#1D3E2C] cursor-pointer'
                      : 'border-[#DCE0D5] dark:border-[#2B3B31] text-[#5A665E] dark:text-[#98A89E] hover:bg-[#ECEEE7] dark:hover:bg-[#233329] cursor-pointer'
                  }`}
                >
                  {field.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => onEdit(field)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ContentFieldsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'fields' | 'categories' | 'todo'>('fields');
  const [loading, setLoading] = useState(true);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [formSettings, setFormSettings] = useState<ContentFormSettings>(() =>
    createDefaultFormSettings()
  );

  // Page view sub-modes (no modals)
  const [viewMode, setViewMode] = useState<'overview' | 'customForm' | 'builtInForm'>('overview');

  // Built-in field editor state
  const [editingBuiltIn, setEditingBuiltIn] = useState<BuiltInFieldConfig | null>(null);
  const [biLabel, setBiLabel] = useState('');
  const [biPlaceholder, setBiPlaceholder] = useState('');
  const [biHelperText, setBiHelperText] = useState('');
  const [biVisible, setBiVisible] = useState(true);
  const [biRequired, setBiRequired] = useState(false);
  const [biShowInList, setBiShowInList] = useState(false);
  const [biLinkedTodoId, setBiLinkedTodoId] = useState<string>('');
  const [biLinkedRequired, setBiLinkedRequired] = useState(false);

  // Custom field editor state
  const [editingCustom, setEditingCustom] = useState<CustomFieldDefinition | null>(null);
  const [cfLabel, setCfLabel] = useState('');
  const [cfType, setCfType] = useState<CustomFieldType>('text');
  const [cfPlaceholder, setCfPlaceholder] = useState('');
  const [cfHelperText, setCfHelperText] = useState('');
  const [cfOptions, setCfOptions] = useState<string[]>([]);
  const [cfNewOption, setCfNewOption] = useState('');
  const [cfRequired, setCfRequired] = useState(false);
  const [cfShowInList, setCfShowInList] = useState(false);
  const [cfLinkedTodoId, setCfLinkedTodoId] = useState<string>('');
  const [cfLinkedRequired, setCfLinkedRequired] = useState(false);

  // Category manager state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState<string>(CATEGORY_COLORS[0].name);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [editCategoryColor, setEditCategoryColor] = useState<string>(CATEGORY_COLORS[0].name);
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

  // To-Do presets state
  const [newTodoLabel, setNewTodoLabel] = useState('');
  const [newTodoLinkedField, setNewTodoLinkedField] = useState<string>('');
  const [newTodoLinkedRequired, setNewTodoLinkedRequired] = useState(false);
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editingTodoLabel, setEditingTodoLabel] = useState('');

  // Status feedback
  const [isSaving, setIsSaving] = useState(false);
  const [deletingCustomId, setDeletingCustomId] = useState<string | null>(null);
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubFields = subscribeUserCustomFields(
      user.uid,
      (fields) => {
        setCustomFields(fields);
        setLoading(false);
      },
      () => setLoading(false)
    );

    const unsubSettings = subscribeContentFormSettings(
      user.uid,
      (settings) => {
        setFormSettings(settings);
        setLoading(false);
      },
      () => setLoading(false)
    );

    const unsubCategories = subscribeUserCategories(
      user.uid,
      (cats) => {
        setCategories(cats);
        setLoading(false);
      },
      () => setLoading(false)
    );

    return () => {
      unsubFields();
      unsubSettings();
      unsubCategories();
    };
  }, [user]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const persistSettings = async (
    nextFields: BuiltInFieldConfig[],
    nextTodos: TodoPresetItem[],
    toastMessage?: string
  ) => {
    if (!user) return;
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await saveContentFormSettings(user.uid, nextFields, nextTodos);
      if (toastMessage) showToast(toastMessage);
    } catch (err: any) {
      console.error('Failed to save settings:', err);
      setErrorMsg(err?.message || 'Failed to save form settings.');
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================
  // Built-in Field Handlers
  // ==========================================

  const sortedBuiltInFields = useMemo(
    () => [...formSettings.builtInFields].sort((a, b) => a.order - b.order),
    [formSettings.builtInFields]
  );

  const builtInFieldMap = useMemo(
    () => new Map(formSettings.builtInFields.map((f) => [f.key, f])),
    [formSettings.builtInFields]
  );

  const sortedTodos = useMemo(
    () => [...formSettings.todoPresets].sort((a, b) => a.order - b.order),
    [formSettings.todoPresets]
  );

  const linkedTodoByFieldKey = useMemo(() => {
    const map = new Map<string, TodoPresetItem>();
    for (const todo of sortedTodos) {
      if (todo.linkedFieldKey && !map.has(todo.linkedFieldKey)) {
        map.set(todo.linkedFieldKey, todo);
      }
    }
    return map;
  }, [sortedTodos]);

  const linkableFieldOptions = useMemo(() => {
    const builtIns = TODO_LINKABLE_BUILT_IN_KEYS.map((key) => {
      const cfg = builtInFieldMap.get(key);
      return {
        value: key,
        label: cfg?.label || key,
        hidden: cfg ? !cfg.visible : false,
      };
    });
    const customs = customFields.map((cf) => ({
      value: `custom:${cf.id}`,
      label: cf.label,
      hidden: false,
    }));
    return { builtIns, customs };
  }, [builtInFieldMap, customFields]);

  const builtInBySection = useMemo(() => {
    const sections: BuiltInFieldSection[] = ['info', 'schedule', 'todo', 'additional', 'reminder'];
    return sections.map((sec) => ({
      section: sec,
      fields: sortedBuiltInFields.filter((f) => f.section === sec),
    }));
  }, [sortedBuiltInFields]);

  const todoFieldConfig = useMemo(
    () =>
      sortedBuiltInFields.find((f) => f.key === 'todo') ||
      DEFAULT_BUILT_IN_FIELDS.find((f) => f.key === 'todo')!,
    [sortedBuiltInFields]
  );

  const applyFieldTodoLink = (
    presets: TodoPresetItem[],
    fieldKey: string,
    targetTodoId: string,
    requiredAfterCheck: boolean
  ): TodoPresetItem[] => {
    return presets.map((t) => {
      if (targetTodoId && t.id === targetTodoId) {
        return {
          ...t,
          linkedFieldKey: fieldKey,
          linkedFieldRequired: requiredAfterCheck,
        };
      }
      if (t.linkedFieldKey === fieldKey) {
        return {
          ...t,
          linkedFieldKey: null,
          linkedFieldRequired: false,
        };
      }
      return t;
    });
  };

  const openEditBuiltIn = (field: BuiltInFieldConfig) => {
    const linked = linkedTodoByFieldKey.get(field.key);
    setEditingBuiltIn(field);
    setBiLabel(field.label);
    setBiPlaceholder(field.placeholder || '');
    setBiHelperText(field.helperText || '');
    setBiVisible(field.visible);
    setBiRequired(field.required);
    setBiShowInList(field.showInList);
    setBiLinkedTodoId(linked?.id || '');
    setBiLinkedRequired(Boolean(linked?.linkedFieldRequired));
    setErrorMsg(null);
    setViewMode('builtInForm');
  };

  const handleToggleBuiltInVisible = async (field: BuiltInFieldConfig) => {
    if (LOCKED_VISIBLE_FIELDS.includes(field.key)) return;
    const nextFields = formSettings.builtInFields.map((f) =>
      f.key === field.key ? { ...f, visible: !f.visible } : f
    );
    setFormSettings((prev) => ({ ...prev, builtInFields: nextFields }));
    await persistSettings(
      nextFields,
      formSettings.todoPresets,
      `${field.label} ${!field.visible ? 'shown' : 'hidden'} in form.`
    );
  };

  const handleReorderBuiltInSection = async (
    section: BuiltInFieldSection,
    reorderedSectionFields: BuiltInFieldConfig[]
  ) => {
    // Preserve the numeric order slots belonging to this section
    const originalSlots = sortedBuiltInFields
      .filter((f) => f.section === section)
      .map((f) => f.order)
      .sort((a, b) => a - b);

    const newOrderByKey = new Map<string, number>();
    reorderedSectionFields.forEach((f, idx) => {
      newOrderByKey.set(f.key, originalSlots[idx] ?? idx);
    });

    const nextFields = formSettings.builtInFields
      .map((f) =>
        newOrderByKey.has(f.key) ? { ...f, order: newOrderByKey.get(f.key)! } : f
      )
      .sort((a, b) => a.order - b.order);

    setFormSettings((prev) => ({ ...prev, builtInFields: nextFields }));
    await persistSettings(nextFields, formSettings.todoPresets);
  };

  const handleSaveBuiltIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBuiltIn) return;
    const trimmedLabel = biLabel.trim();
    if (!trimmedLabel) {
      setErrorMsg('Field label is required.');
      return;
    }

    const isLockedVis = LOCKED_VISIBLE_FIELDS.includes(editingBuiltIn.key);
    const isLockedReq = LOCKED_REQUIRED_FIELDS.includes(editingBuiltIn.key);
    const supportsTodoTrigger = TODO_LINKABLE_BUILT_IN_KEYS.includes(editingBuiltIn.key);

    const nextFields = formSettings.builtInFields.map((f) =>
      f.key === editingBuiltIn.key
        ? {
            ...f,
            label: trimmedLabel.slice(0, 100),
            placeholder: SUPPORTS_PLACEHOLDER_FIELDS.includes(f.key)
              ? biPlaceholder.trim().slice(0, 200)
              : f.placeholder,
            helperText: biHelperText.trim().slice(0, 300),
            visible: isLockedVis ? true : supportsTodoTrigger && biLinkedTodoId ? true : biVisible,
            required: isLockedReq
              ? true
              : SUPPORTS_REQUIRED_FIELDS.includes(f.key)
              ? biRequired
              : f.required,
            showInList: SUPPORTS_LIST_TOGGLE_FIELDS.includes(f.key) ? biShowInList : f.showInList,
          }
        : f
    );

    const nextTodos = supportsTodoTrigger
      ? applyFieldTodoLink(
          formSettings.todoPresets,
          editingBuiltIn.key,
          biLinkedTodoId,
          biLinkedRequired
        )
      : formSettings.todoPresets;

    setFormSettings((prev) => ({
      ...prev,
      builtInFields: nextFields,
      todoPresets: nextTodos,
    }));
    await persistSettings(nextFields, nextTodos, `Updated "${trimmedLabel}" field.`);
    setViewMode('overview');
    setEditingBuiltIn(null);
  };

  const handleResetBuiltInDefaults = async () => {
    const resetFields = DEFAULT_BUILT_IN_FIELDS.map((f) => ({ ...f }));
    setFormSettings((prev) => ({ ...prev, builtInFields: resetFields }));
    await persistSettings(resetFields, formSettings.todoPresets, 'Built-in fields reset to defaults.');
  };

  // ==========================================
  // Custom Field Handlers & Grip Reorder
  // ==========================================

  const resetCustomForm = () => {
    setViewMode('overview');
    setEditingCustom(null);
    setCfLabel('');
    setCfType('text');
    setCfPlaceholder('');
    setCfHelperText('');
    setCfOptions([]);
    setCfNewOption('');
    setCfRequired(false);
    setCfShowInList(false);
    setCfLinkedTodoId('');
    setCfLinkedRequired(false);
    setErrorMsg(null);
  };

  const openCreateCustomForm = () => {
    setEditingCustom(null);
    setCfLabel('');
    setCfType('text');
    setCfPlaceholder('');
    setCfHelperText('');
    setCfOptions(['Option 1', 'Option 2']);
    setCfNewOption('');
    setCfRequired(false);
    setCfShowInList(false);
    setCfLinkedTodoId('');
    setCfLinkedRequired(false);
    setErrorMsg(null);
    setViewMode('customForm');
  };

  const openEditCustomForm = (field: CustomFieldDefinition) => {
    const linked = linkedTodoByFieldKey.get(`custom:${field.id}`);
    setEditingCustom(field);
    setCfLabel(field.label);
    setCfType(field.type);
    setCfPlaceholder(field.placeholder || '');
    setCfHelperText(field.helperText || '');
    setCfOptions(
      field.options && field.options.length > 0 ? [...field.options] : ['Option 1', 'Option 2']
    );
    setCfNewOption('');
    setCfRequired(Boolean(field.required));
    setCfShowInList(Boolean(field.showInList));
    setCfLinkedTodoId(linked?.id || '');
    setCfLinkedRequired(Boolean(linked?.linkedFieldRequired));
    setErrorMsg(null);
    setViewMode('customForm');
  };

  const currentCustomMeta = getCustomFieldTypeMeta(cfType);

  const handleAddCustomOption = () => {
    const trimmed = cfNewOption.trim();
    if (!trimmed) return;
    if (cfOptions.some((o) => o.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg('That option already exists.');
      return;
    }
    setCfOptions((prev) => [...prev, trimmed]);
    setCfNewOption('');
    setErrorMsg(null);
  };

  const handleSaveCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmedLabel = cfLabel.trim();
    if (!trimmedLabel) {
      setErrorMsg('Field label is required.');
      return;
    }

    const duplicate = customFields.find(
      (f) => f.id !== editingCustom?.id && f.label.toLowerCase() === trimmedLabel.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg('A custom field with this label already exists.');
      return;
    }

    const cleanedOptions = cfOptions.map((o) => o.trim()).filter(Boolean);
    if (currentCustomMeta.hasOptions && cleanedOptions.length === 0) {
      setErrorMsg('Please add at least one option for this field type.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const payload: CustomFieldFormData = {
        label: trimmedLabel,
        type: cfType,
        placeholder: currentCustomMeta.supportsPlaceholder ? cfPlaceholder.trim() : '',
        helperText: cfHelperText.trim(),
        options: currentCustomMeta.hasOptions ? cleanedOptions : [],
        required: cfRequired,
        showInList: cfShowInList,
        order: editingCustom
          ? editingCustom.order
          : customFields.length > 0
          ? Math.max(...customFields.map((f) => f.order || 0)) + 1
          : 0,
      };

      let savedFieldId = editingCustom?.id;
      if (editingCustom) {
        await updateCustomField(user.uid, editingCustom.id, payload);
      } else {
        const created = await createCustomField(user.uid, payload);
        savedFieldId = created.id;
      }

      if (savedFieldId) {
        const customKey = `custom:${savedFieldId}`;
        const existingLinked = linkedTodoByFieldKey.get(customKey);
        const linkChanged =
          (existingLinked?.id || '') !== cfLinkedTodoId ||
          (Boolean(existingLinked?.linkedFieldRequired) !== cfLinkedRequired &&
            Boolean(cfLinkedTodoId));

        if (linkChanged) {
          const nextTodos = applyFieldTodoLink(
            formSettings.todoPresets,
            customKey,
            cfLinkedTodoId,
            cfLinkedRequired
          );
          setFormSettings((prev) => ({ ...prev, todoPresets: nextTodos }));
          await saveContentFormSettings(user.uid, formSettings.builtInFields, nextTodos);
        }
      }

      showToast(
        editingCustom
          ? `Updated custom field "${trimmedLabel}".`
          : `Created custom field "${trimmedLabel}".`
      );
      resetCustomForm();
    } catch (err: any) {
      console.error('Error saving custom field:', err);
      setErrorMsg(err?.message || 'Failed to save custom field.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCustomField = async (fieldId: string) => {
    if (!user) return;
    setDeletingCustomId(fieldId);
    try {
      await deleteCustomField(user.uid, fieldId);
      const customKey = `custom:${fieldId}`;
      const hadLink = formSettings.todoPresets.some((t) => t.linkedFieldKey === customKey);
      if (hadLink) {
        const nextTodos = formSettings.todoPresets.map((t) =>
          t.linkedFieldKey === customKey
            ? { ...t, linkedFieldKey: null, linkedFieldRequired: false }
            : t
        );
        setFormSettings((prev) => ({ ...prev, todoPresets: nextTodos }));
        await saveContentFormSettings(user.uid, formSettings.builtInFields, nextTodos);
      }
      setConfirmDeleteCustomId(null);
      showToast('Custom field deleted.');
    } catch (err) {
      console.error('Error deleting field:', err);
    } finally {
      setDeletingCustomId(null);
    }
  };

  const handleCommitCustomFieldOrder = async (reordered: CustomFieldDefinition[]) => {
    if (!user) return;
    setCustomFields(reordered.map((f, idx) => ({ ...f, order: idx })));
    try {
      await Promise.all(
        reordered.map((f, idx) => updateCustomField(user.uid, f.id, { order: idx }))
      );
    } catch (err) {
      console.error('Failed to reorder custom fields:', err);
      setErrorMsg('Failed to save custom field order.');
    }
  };

  const customFieldReorder = useGripReorder({
    groupKey: 'custom-fields',
    items: customFields,
    getId: (f) => f.id,
    onCommit: handleCommitCustomFieldOrder,
    disabled: isSaving || Boolean(confirmDeleteCustomId),
  });

  // ==========================================
  // Category Handlers & Grip Reorder
  // ==========================================

  const handleAddCategory = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) return;
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const duplicate = categories.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg(`Category "${duplicate.name}" already exists.`);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const nextOrder =
        categories.length > 0
          ? Math.max(...categories.map((c, idx) => (typeof c.order === 'number' ? c.order : idx))) + 1
          : 0;
      await createCategory(user.uid, trimmed, newCategoryColor, nextOrder);
      setNewCategoryName('');
      showToast(`Added category "${trimmed}".`);
    } catch (err: any) {
      console.error('Failed to create category:', err);
      setErrorMsg(err?.message || 'Failed to add category.');
    } finally {
      setIsSaving(false);
    }
  };

  const startEditCategory = (cat: CategoryItem) => {
    setEditingCategoryId(cat.id);
    setEditCategoryName(cat.name);
    setEditCategoryColor(cat.color || CATEGORY_COLORS[0].name);
    setConfirmDeleteCategoryId(null);
    setErrorMsg(null);
  };

  const handleSaveCategoryEdit = async (cat: CategoryItem) => {
    if (!user) return;
    const trimmed = editCategoryName.trim();
    if (!trimmed) {
      setErrorMsg('Category name is required.');
      return;
    }

    const duplicate = categories.find(
      (c) => c.id !== cat.id && c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setErrorMsg(`Category "${duplicate.name}" already exists.`);
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await updateCategory(
        user.uid,
        cat.id,
        { name: trimmed, color: editCategoryColor },
        cat.name
      );
      setEditingCategoryId(null);
      showToast(`Updated category "${trimmed}".`);
    } catch (err: any) {
      console.error('Failed to update category:', err);
      setErrorMsg(err?.message || 'Failed to update category.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCategoryItem = async (catId: string) => {
    if (!user) return;
    setDeletingCategoryId(catId);
    setErrorMsg(null);
    try {
      await deleteCategory(user.uid, catId);
      setConfirmDeleteCategoryId(null);
      showToast('Category deleted.');
    } catch (err: any) {
      console.error('Failed to delete category:', err);
      setErrorMsg(err?.message || 'Failed to delete category.');
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const handleCommitCategoryOrder = async (reordered: CategoryItem[]) => {
    if (!user) return;
    setCategories(reordered.map((c, idx) => ({ ...c, order: idx })));
    try {
      await reorderCategories(user.uid, reordered);
    } catch (err: any) {
      console.error('Failed to reorder categories:', err);
      setErrorMsg(err?.message || 'Failed to save category order.');
    }
  };

  const categoryReorder = useGripReorder({
    groupKey: 'categories',
    items: categories,
    getId: (c) => c.id,
    onCommit: handleCommitCategoryOrder,
    disabled: isSaving || Boolean(editingCategoryId) || Boolean(confirmDeleteCategoryId),
  });

  // ==========================================
  // To-Do Presets Handlers & Grip Reorder
  // ==========================================

  const defaultTodoCount = useMemo(
    () => sortedTodos.filter((t) => t.isDefault).length,
    [sortedTodos]
  );

  const handleAddTodoPreset = async () => {
    const trimmed = newTodoLabel.trim();
    if (!trimmed) return;
    if (sortedTodos.length >= 50) {
      setErrorMsg('Maximum 50 To-Do preset items allowed.');
      return;
    }

    const chosenLink = newTodoLinkedField || null;
    const newItem: TodoPresetItem = {
      id: `todo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      label: trimmed.slice(0, 200),
      isDefault: true,
      order: sortedTodos.length,
      linkedFieldKey: chosenLink,
      linkedFieldRequired: chosenLink ? newTodoLinkedRequired : false,
    };

    // Keep 1-to-1 field link ownership across To-Do presets
    const cleanedExisting = chosenLink
      ? sortedTodos.map((t) =>
          t.linkedFieldKey === chosenLink
            ? { ...t, linkedFieldKey: null, linkedFieldRequired: false }
            : t
        )
      : sortedTodos;

    // Ensure a linked built-in field is visible so it reveals when checked
    const nextFields =
      chosenLink && !chosenLink.startsWith('custom:')
        ? formSettings.builtInFields.map((f) =>
            f.key === chosenLink && !f.visible ? { ...f, visible: true } : f
          )
        : formSettings.builtInFields;

    const nextTodos = [...cleanedExisting, newItem];
    setNewTodoLabel('');
    setNewTodoLinkedField('');
    setNewTodoLinkedRequired(false);
    setFormSettings((prev) => ({
      ...prev,
      builtInFields: nextFields,
      todoPresets: nextTodos,
    }));
    await persistSettings(nextFields, nextTodos, `Added "${newItem.label}".`);
  };

  const handleToggleTodoDefault = async (todoId: string) => {
    const nextTodos = sortedTodos.map((t) =>
      t.id === todoId ? { ...t, isDefault: !t.isDefault } : t
    );
    setFormSettings((prev) => ({ ...prev, todoPresets: nextTodos }));
    await persistSettings(formSettings.builtInFields, nextTodos);
  };

  const handleSetTodoLinkedField = async (todoId: string, fieldKey: string | null) => {
    const cleanKey = fieldKey || null;
    const nextTodos = sortedTodos.map((t) => {
      if (t.id === todoId) {
        return {
          ...t,
          linkedFieldKey: cleanKey,
          linkedFieldRequired: cleanKey ? Boolean(t.linkedFieldRequired) : false,
        };
      }
      if (cleanKey && t.linkedFieldKey === cleanKey) {
        return {
          ...t,
          linkedFieldKey: null,
          linkedFieldRequired: false,
        };
      }
      return t;
    });

    const nextFields =
      cleanKey && !cleanKey.startsWith('custom:')
        ? formSettings.builtInFields.map((f) =>
            f.key === cleanKey && !f.visible ? { ...f, visible: true } : f
          )
        : formSettings.builtInFields;

    setFormSettings((prev) => ({
      ...prev,
      builtInFields: nextFields,
      todoPresets: nextTodos,
    }));
    await persistSettings(
      nextFields,
      nextTodos,
      cleanKey ? 'Linked field updated.' : 'Field unlinked from To-Do item.'
    );
  };

  const handleSetTodoLinkedRequired = async (todoId: string, required: boolean) => {
    const nextTodos = sortedTodos.map((t) =>
      t.id === todoId ? { ...t, linkedFieldRequired: required } : t
    );
    setFormSettings((prev) => ({ ...prev, todoPresets: nextTodos }));
    await persistSettings(
      formSettings.builtInFields,
      nextTodos,
      required ? 'Field set to required after check.' : 'Field set to optional after check.'
    );
  };

  const handleSaveTodoEdit = async (todoId: string) => {
    const trimmed = editingTodoLabel.trim();
    setEditingTodoId(null);
    if (!trimmed) return;

    const nextTodos = sortedTodos.map((t) =>
      t.id === todoId ? { ...t, label: trimmed.slice(0, 200) } : t
    );
    setFormSettings((prev) => ({ ...prev, todoPresets: nextTodos }));
    await persistSettings(formSettings.builtInFields, nextTodos, 'To-Do item updated.');
  };

  const handleDeleteTodoPreset = async (todoId: string) => {
    const nextTodos = sortedTodos
      .filter((t) => t.id !== todoId)
      .map((t, idx) => ({ ...t, order: idx }));
    setFormSettings((prev) => ({ ...prev, todoPresets: nextTodos }));
    await persistSettings(formSettings.builtInFields, nextTodos, 'To-Do item removed.');
  };

  const handleCommitTodoOrder = async (reordered: TodoPresetItem[]) => {
    const reindexed = reordered.map((t, idx) => ({ ...t, order: idx }));
    setFormSettings((prev) => ({ ...prev, todoPresets: reindexed }));
    await persistSettings(formSettings.builtInFields, reindexed);
  };

  const todoReorder = useGripReorder({
    groupKey: 'todo-presets',
    items: sortedTodos,
    getId: (t) => t.id,
    onCommit: handleCommitTodoOrder,
    disabled: isSaving || Boolean(editingTodoId),
  });

  const handleResetTodoDefaults = async () => {
    const resetTodos = DEFAULT_TODO_PRESETS.map((t) => ({ ...t }));
    setFormSettings((prev) => ({ ...prev, todoPresets: resetTodos }));
    await persistSettings(formSettings.builtInFields, resetTodos, 'To-Do items reset to defaults.');
  };

  const handleUpdateTodoSectionLabel = async (newLabel: string) => {
    const clean = newLabel.trim().slice(0, 100) || 'To-Do';
    const nextFields = formSettings.builtInFields.map((f) =>
      f.key === 'todo' ? { ...f, label: clean } : f
    );
    setFormSettings((prev) => ({ ...prev, builtInFields: nextFields }));
    await persistSettings(nextFields, formSettings.todoPresets, 'To-Do section label saved.');
  };

  // ==========================================
  // Render Sub-Views
  // ==========================================

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-16 gap-3">
        <div className="w-7 h-7 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">Loading form settings...</span>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full">
      {/* Top Back Navigation */}
      <div className="mb-5">
        {viewMode === 'overview' ? (
          <button
            type="button"
            onClick={() => navigate('/content')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Content</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setViewMode('overview');
              setEditingBuiltIn(null);
              setEditingCustom(null);
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Fields & To-Do Settings</span>
          </button>
        )}
      </div>

      {/* Page Header */}
      <header className="flex items-start sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
            {viewMode === 'builtInForm' && editingBuiltIn
              ? `Edit Field: ${editingBuiltIn.label}`
              : viewMode === 'customForm'
              ? editingCustom
                ? `Edit Custom Field: ${editingCustom.label}`
                : 'New Custom Field'
              : 'Fields & Settings'}
          </h1>
          <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
            {viewMode === 'builtInForm'
              ? 'Customize label, visibility, requirement, and list display for this built-in field.'
              : viewMode === 'customForm'
              ? 'Configure field type, choices, and validation for your content form.'
              : 'Manage form fields, categories, and default To-Do tasks.'}
          </p>
        </div>

        {viewMode === 'overview' && activeTab === 'fields' && (
          <Button
            type="button"
            variant="filled"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={openCreateCustomForm}
            className="hidden md:inline-flex"
          >
            New Custom Field
          </Button>
        )}
      </header>

      {/* Feedback Banners */}
      {successMsg && (
        <div className="p-3.5 mb-5 rounded-xl bg-[#E9F4EA] dark:bg-[#133120] border border-[#C4E0C8] dark:border-[#2C5A41] text-[#1B5E31] dark:text-[#86EFAC] text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 mb-5 rounded-xl bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* VIEW MODE 1: EDIT BUILT-IN FIELD */}
      {viewMode === 'builtInForm' && editingBuiltIn && (
        <form
          onSubmit={handleSaveBuiltIn}
          className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
              Field Label *
            </label>
            <input
              type="text"
              value={biLabel}
              onChange={(e) => setBiLabel(e.target.value)}
              maxLength={100}
              autoFocus
              className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
            />
            <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">
              Section: {getSectionName(editingBuiltIn.section)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SUPPORTS_PLACEHOLDER_FIELDS.includes(editingBuiltIn.key) && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                  Placeholder (optional)
                </label>
                <input
                  type="text"
                  value={biPlaceholder}
                  onChange={(e) => setBiPlaceholder(e.target.value)}
                  maxLength={200}
                  className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                />
              </div>
            )}

            <div
              className={`flex flex-col gap-1.5 ${
                SUPPORTS_PLACEHOLDER_FIELDS.includes(editingBuiltIn.key) ? '' : 'sm:col-span-2'
              }`}
            >
              <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                Helper Text (optional)
              </label>
              <input
                type="text"
                value={biHelperText}
                onChange={(e) => setBiHelperText(e.target.value)}
                maxLength={300}
                placeholder="Short instruction shown under the field"
                className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
              />
            </div>
          </div>

          {TODO_LINKABLE_BUILT_IN_KEYS.includes(editingBuiltIn.key) && (
            <div className="p-4 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] flex flex-col gap-3">
              <div>
                <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                  To-Do Trigger (Conditional Appearance)
                </div>
                <p className="text-[11px] text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                  Choose whether this field always appears in the form or only reveals beneath a To-Do item when checked.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <select
                  value={biLinkedTodoId}
                  onChange={(e) => {
                    setBiLinkedTodoId(e.target.value);
                    if (e.target.value) setBiVisible(true);
                  }}
                  className="flex-1 bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                >
                  <option value="">Always show in {getSectionName(editingBuiltIn.section)}</option>
                  {sortedTodos.map((t) => (
                    <option key={t.id} value={t.id}>
                      Show when &ldquo;{t.label}&rdquo; is checked
                    </option>
                  ))}
                </select>

                {biLinkedTodoId && (
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EAECE4] dark:bg-[#1D2B23] border border-[#DCE0D5] dark:border-[#2B3B31] self-start">
                    <button
                      type="button"
                      onClick={() => setBiLinkedRequired(false)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        !biLinkedRequired
                          ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                          : 'text-[#5A665E] dark:text-[#98A89E]'
                      }`}
                    >
                      Optional
                    </button>
                    <button
                      type="button"
                      onClick={() => setBiLinkedRequired(true)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        biLinkedRequired
                          ? 'bg-white dark:bg-[#233329] text-[#C62828] dark:text-[#FCA5A5] shadow-xs font-semibold'
                          : 'text-[#5A665E] dark:text-[#98A89E]'
                      }`}
                    >
                      Required after check
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label
              className={`flex items-center justify-between p-3.5 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] ${
                LOCKED_VISIBLE_FIELDS.includes(editingBuiltIn.key) || Boolean(biLinkedTodoId)
                  ? 'opacity-65 cursor-not-allowed'
                  : 'cursor-pointer'
              }`}
            >
              <div className="pr-2">
                <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                  Show in form
                </div>
                <div className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  {LOCKED_VISIBLE_FIELDS.includes(editingBuiltIn.key)
                    ? 'Required core field'
                    : biLinkedTodoId
                    ? 'Shown when To-Do is checked'
                    : 'Visible when adding/editing'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={biLinkedTodoId ? true : biVisible}
                disabled={
                  LOCKED_VISIBLE_FIELDS.includes(editingBuiltIn.key) || Boolean(biLinkedTodoId)
                }
                onChange={(e) => setBiVisible(e.target.checked)}
                className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8]"
              />
            </label>

            {SUPPORTS_REQUIRED_FIELDS.includes(editingBuiltIn.key) && !biLinkedTodoId && (
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] cursor-pointer">
                <div className="pr-2">
                  <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                    Required field
                  </div>
                  <div className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                    Must be filled to save
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={biRequired}
                  onChange={(e) => setBiRequired(e.target.checked)}
                  className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8]"
                />
              </label>
            )}

            {SUPPORTS_LIST_TOGGLE_FIELDS.includes(editingBuiltIn.key) && (
              <label className="flex items-center justify-between p-3.5 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] cursor-pointer">
                <div className="pr-2">
                  <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                    Show in Content list
                  </div>
                  <div className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                    Display summary on rows
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={biShowInList}
                  onChange={(e) => setBiShowInList(e.target.checked)}
                  className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8]"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C]">
            <Button
              type="button"
              variant="outlined"
              onClick={() => {
                setViewMode('overview');
                setEditingBuiltIn(null);
              }}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="filled" loading={isSaving}>
              Save Field
            </Button>
          </div>
        </form>
      )}

      {/* VIEW MODE 2: CREATE / EDIT CUSTOM FIELD */}
      {viewMode === 'customForm' && (
        <form
          onSubmit={handleSaveCustomField}
          className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-5"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
              Field Label *
            </label>
            <input
              type="text"
              value={cfLabel}
              onChange={(e) => setCfLabel(e.target.value)}
              placeholder="e.g. Sponsorship Link, Content Pillar, Target Platform..."
              maxLength={100}
              autoFocus
              className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
              Field Type *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CUSTOM_FIELD_TYPES.map((item) => {
                const isSelected = cfType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setCfType(item.type)}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#E9F1E5] dark:bg-[#1D3E2C] border-[#19422D] dark:border-[#6EE7A8] text-[#19422D] dark:text-[#C7F5DA]'
                        : 'bg-white dark:bg-[#141E19] border-[#E4E6DE] dark:border-[#28362D] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F6F7F2] dark:hover:bg-[#1B2821]'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">{getFieldIcon(item.type)}</div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      <div className="text-[11px] opacity-75 leading-tight mt-0.5">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {currentCustomMeta.hasOptions && (
            <div className="flex flex-col gap-2.5 p-4 rounded-xl bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                  Options ({cfOptions.length})
                </label>
                <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  Choices shown in the form
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {cfOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[#5A665E] dark:text-[#98A89E] w-5 text-right tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setCfOptions((prev) =>
                          prev.map((o, i) => (i === idx ? e.target.value : o))
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setCfOptions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1.5 rounded-lg text-[#5A665E] hover:text-[#C62828] hover:bg-[#FDECEA] dark:text-[#98A89E] dark:hover:text-[#F87171] dark:hover:bg-[#451618] cursor-pointer"
                      title="Remove option"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={cfNewOption}
                  onChange={(e) => setCfNewOption(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomOption();
                    }
                  }}
                  placeholder="Add new option..."
                  className="flex-1 bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                />
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleAddCustomOption}
                  disabled={!cfNewOption.trim()}
                >
                  Add Option
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {currentCustomMeta.supportsPlaceholder && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                  Placeholder (optional)
                </label>
                <input
                  type="text"
                  value={cfPlaceholder}
                  onChange={(e) => setCfPlaceholder(e.target.value)}
                  placeholder="e.g. https://..."
                  maxLength={200}
                  className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                />
              </div>
            )}

            <div
              className={`flex flex-col gap-1.5 ${
                currentCustomMeta.supportsPlaceholder ? '' : 'sm:col-span-2'
              }`}
            >
              <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                Helper Text (optional)
              </label>
              <input
                type="text"
                value={cfHelperText}
                onChange={(e) => setCfHelperText(e.target.value)}
                placeholder="Short instruction shown under the field"
                maxLength={300}
                className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] flex flex-col gap-3">
            <div>
              <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                To-Do Trigger (Conditional Appearance)
              </div>
              <p className="text-[11px] text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                Always display in Custom Fields, or reveal beneath a specific To-Do item when checked.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <select
                value={cfLinkedTodoId}
                onChange={(e) => setCfLinkedTodoId(e.target.value)}
                className="flex-1 bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-2 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
              >
                <option value="">Always show in Custom Fields</option>
                {sortedTodos.map((t) => (
                  <option key={t.id} value={t.id}>
                    Show when &ldquo;{t.label}&rdquo; is checked
                  </option>
                ))}
              </select>

              {cfLinkedTodoId && (
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EAECE4] dark:bg-[#1D2B23] border border-[#DCE0D5] dark:border-[#2B3B31] self-start">
                  <button
                    type="button"
                    onClick={() => setCfLinkedRequired(false)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      !cfLinkedRequired
                        ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                        : 'text-[#5A665E] dark:text-[#98A89E]'
                    }`}
                  >
                    Optional
                  </button>
                  <button
                    type="button"
                    onClick={() => setCfLinkedRequired(true)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      cfLinkedRequired
                        ? 'bg-white dark:bg-[#233329] text-[#C62828] dark:text-[#FCA5A5] shadow-xs font-semibold'
                        : 'text-[#5A665E] dark:text-[#98A89E]'
                    }`}
                  >
                    Required after check
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            {!cfLinkedTodoId && (
              <label className="flex-1 flex items-center justify-between p-3 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                    Required field
                  </div>
                  <div className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                    Must be filled before saving content
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={cfRequired}
                  onChange={(e) => setCfRequired(e.target.checked)}
                  className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8] cursor-pointer"
                />
              </label>
            )}

            <label className="flex-1 flex items-center justify-between p-3 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] bg-[#F9FAF6] dark:bg-[#141E19] cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                  Show in Content list
                </div>
                <div className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  Display value summary on list rows
                </div>
              </div>
              <input
                type="checkbox"
                checked={cfShowInList}
                onChange={(e) => setCfShowInList(e.target.checked)}
                className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8] cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#ECEEE7] dark:border-[#26362C]">
            <Button
              type="button"
              variant="outlined"
              onClick={resetCustomForm}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="filled" loading={isSaving}>
              {editingCustom ? 'Save Changes' : 'Create Field'}
            </Button>
          </div>
        </form>
      )}

      {/* VIEW MODE 3: OVERVIEW (FIELDS TAB, CATEGORIES TAB, TO-DO TAB) */}
      {viewMode === 'overview' && (
        <div className="flex flex-col gap-5">
          {/* Segmented Tab Bar */}
          <div className="inline-flex self-start items-center gap-1 p-1 rounded-xl bg-[#EAECE4] dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#28362D] max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('fields');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'fields'
                  ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                  : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                Form Fields ({sortedBuiltInFields.length + customFields.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('categories');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'categories'
                  ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                  : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="tabular-nums">Categories ({categories.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('todo');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'todo'
                  ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                  : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                To-Do ({defaultTodoCount}/{sortedTodos.length})
              </span>
            </button>
          </div>

          {activeTab === 'fields' ? (
            <div className="flex flex-col gap-5 pb-16 md:pb-0">
              {/* Built-In Form Fields Card (grouped by section with grip drag + mobile long-tap) */}
              <section className="bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-[#ECEEE7] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                      Existing Form Fields
                    </h2>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                      Drag the grip handle (or long-tap on mobile) to reorder within sections.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetBuiltInDefaults}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset defaults</span>
                  </button>
                </div>

                <div>
                  {builtInBySection.map(({ section, fields }) => (
                    <SectionBuiltInList
                      key={section}
                      section={section}
                      fields={fields}
                      linkedTodoMap={linkedTodoByFieldKey}
                      isSaving={isSaving}
                      onReorderSection={handleReorderBuiltInSection}
                      onToggleVisible={handleToggleBuiltInVisible}
                      onEdit={openEditBuiltIn}
                    />
                  ))}
                </div>
              </section>

              {/* Custom Fields Card */}
              <section className="bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-[#ECEEE7] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                      Custom Fields ({customFields.length})
                    </h2>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                      Extra inputs such as reference links, dropdowns, radio groups, or dates.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="tonal"
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={openCreateCustomForm}
                    className="hidden md:inline-flex"
                  >
                    Add Custom Field
                  </Button>
                </div>

                {customFields.length === 0 ? (
                  <div className="py-10 px-6 text-center flex flex-col items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center">
                      <SlidersHorizontal className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                        No custom fields yet
                      </p>
                      <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-1 max-w-sm">
                        Create custom fields for sponsorship links, campaign tags, or anything outside the built-in form.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="filled"
                      size="sm"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={openCreateCustomForm}
                      className="hidden md:inline-flex"
                    >
                      Create First Custom Field
                    </Button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                    {customFieldReorder.orderedItems.map((field) => {
                      const meta = getCustomFieldTypeMeta(field.type);
                      const isConfirming = confirmDeleteCustomId === field.id;
                      const isDragged = customFieldReorder.draggingId === field.id;
                      const canReorder = customFields.length > 1;
                      const linkedTodo = linkedTodoByFieldKey.get(`custom:${field.id}`);

                      return (
                        <div
                          key={field.id}
                          {...customFieldReorder.getRowProps(field.id)}
                          className={`px-3 sm:px-5 py-3.5 transition-all flex items-center justify-between gap-2.5 select-none ${
                            isDragged
                              ? 'bg-[#EEF5EC] dark:bg-[#1E3328] ring-2 ring-[#19422D] dark:ring-[#6EE7A8] shadow-md relative z-10'
                              : 'bg-white dark:bg-[#17221C] hover:bg-[#F9FAF6] dark:hover:bg-[#1C2921]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div
                              {...(canReorder ? customFieldReorder.getGripProps(field.id) : {})}
                              className={`p-1.5 -ml-1 rounded-lg shrink-0 touch-none ${
                                canReorder
                                  ? 'text-[#8A968E] hover:text-[#142018] dark:text-[#6B7C71] dark:hover:text-[#ECF2EE] cursor-grab active:cursor-grabbing'
                                  : 'text-[#D0D5C8] dark:text-[#2B3B31] cursor-default'
                              }`}
                              title={canReorder ? 'Drag or long-press to reorder' : undefined}
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>

                            <div className="w-8 h-8 rounded-lg bg-[#F1F4EC] dark:bg-[#1E2C24] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
                              {getFieldIcon(field.type)}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE] truncate">
                                  {field.label}
                                </span>
                                {linkedTodo ? (
                                  <span
                                    className={`text-[11px] font-medium ${
                                      linkedTodo.linkedFieldRequired
                                        ? 'text-[#C62828] dark:text-[#F87171]'
                                        : 'text-[#5A665E] dark:text-[#98A89E]'
                                    }`}
                                  >
                                    {linkedTodo.linkedFieldRequired
                                      ? 'Required after check'
                                      : 'Optional after check'}
                                  </span>
                                ) : (
                                  field.required && (
                                    <span className="text-[11px] font-medium text-[#C62828] dark:text-[#F87171]">
                                      Required
                                    </span>
                                  )
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5 flex-wrap">
                                <span>{meta.label}</span>
                                {linkedTodo && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#19422D] dark:text-[#6EE7A8] font-medium">
                                      When &ldquo;{linkedTodo.label}&rdquo; checked
                                    </span>
                                  </>
                                )}
                                {meta.hasOptions && field.options && field.options.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate max-w-[200px]">
                                      {field.options.join(', ')}
                                    </span>
                                  </>
                                )}
                                {field.showInList && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#19422D] dark:text-[#6EE7A8]">
                                      Shown in list
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isConfirming ? (
                              <div className="flex items-center gap-1.5 bg-[#FDECEA] dark:bg-[#451618] px-2.5 py-1 rounded-lg border border-[#F5C6C3] dark:border-[#6B2326]">
                                <span className="text-xs font-medium text-[#9E1C1C] dark:text-[#FCA5A5]">
                                  Delete?
                                </span>
                                <button
                                  type="button"
                                  disabled={deletingCustomId === field.id}
                                  onClick={() => handleDeleteCustomField(field.id)}
                                  className="px-2 py-0.5 rounded bg-[#C62828] text-white text-xs font-medium hover:bg-[#A61E1E] cursor-pointer"
                                >
                                  {deletingCustomId === field.id ? '...' : 'Yes'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCustomId(null)}
                                  className="px-2 py-0.5 rounded bg-white dark:bg-[#17221C] text-[#5A665E] dark:text-[#98A89E] text-xs font-medium border border-[#DCE0D5] dark:border-[#2B3B31] cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditCustomForm(field)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] transition-colors cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCustomId(field.id)}
                                  className="p-1.5 rounded-lg text-[#5A665E] hover:text-[#C62828] hover:bg-[#FDECEA] dark:text-[#98A89E] dark:hover:text-[#F87171] dark:hover:bg-[#451618] transition-colors cursor-pointer"
                                  title="Delete field"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : activeTab === 'categories' ? (
            /* CATEGORIES TAB */
            <div className="flex flex-col gap-5">
              <section className="bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-[#ECEEE7] dark:border-[#26362C]">
                  <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                    Manage Categories ({categories.length})
                  </h2>
                  <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5">
                    Add, rename, set badge color, delete, or drag grip (long-tap on mobile) to reorder categories shared across Content and Files.
                  </p>
                </div>

                {/* Add Category Form */}
                <form
                  onSubmit={handleAddCategory}
                  className="p-4 sm:px-5 bg-[#F9FAF6] dark:bg-[#141E19] border-b border-[#ECEEE7] dark:border-[#26362C] flex flex-col gap-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      maxLength={100}
                      placeholder="New category name (e.g. Tutorials, Sound Design)..."
                      className="flex-1 bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                    />
                    <Button
                      type="submit"
                      variant="filled"
                      size="md"
                      icon={<Plus className="w-4 h-4" />}
                      disabled={!newCategoryName.trim() || isSaving}
                    >
                      Add
                    </Button>
                  </div>

                  {/* Color Swatch Picker */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E] mr-1">
                      Badge color:
                    </span>
                    {CATEGORY_COLORS.map((colorOpt) => {
                      const isSelected = newCategoryColor === colorOpt.name;
                      return (
                        <button
                          key={colorOpt.name}
                          type="button"
                          onClick={() => setNewCategoryColor(colorOpt.name)}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                            isSelected
                              ? `${colorOpt.bg} ring-2 ring-[#19422D]/25 dark:ring-[#6EE7A8]/30 font-semibold`
                              : 'bg-white dark:bg-[#17221C] border-[#DCE0D5] dark:border-[#2B3B31] text-[#5A665E] dark:text-[#98A89E] hover:border-[#B9C1B0]'
                          }`}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full ${colorOpt.swatch}`} />
                          <span>{colorOpt.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </form>

                {categories.length === 0 ? (
                  <div className="py-10 px-6 text-center flex flex-col items-center gap-2">
                    <Tag className="w-6 h-6 text-[#8A968E] dark:text-[#6B7C71]" />
                    <p className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                      No categories yet
                    </p>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E] max-w-sm">
                      Create categories above to organize your content items and reference files.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                    {categoryReorder.orderedItems.map((cat) => {
                      const isEditingCat = editingCategoryId === cat.id;
                      const isConfirmingDel = confirmDeleteCategoryId === cat.id;
                      const isDragged = categoryReorder.draggingId === cat.id;
                      const canReorder = categories.length > 1 && !isEditingCat;

                      return (
                        <div
                          key={cat.id}
                          {...categoryReorder.getRowProps(cat.id)}
                          className={`px-3 sm:px-5 py-3.5 transition-all select-none ${
                            isDragged
                              ? 'bg-[#EEF5EC] dark:bg-[#1E3328] ring-2 ring-[#19422D] dark:ring-[#6EE7A8] shadow-md relative z-10'
                              : 'bg-white dark:bg-[#17221C] hover:bg-[#F9FAF6] dark:hover:bg-[#1C2921]'
                          }`}
                        >
                          {isEditingCat ? (
                            <div className="flex flex-col gap-3">
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={editCategoryName}
                                  onChange={(e) => setEditCategoryName(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveCategoryEdit(cat);
                                    } else if (e.key === 'Escape') {
                                      setEditingCategoryId(null);
                                    }
                                  }}
                                  maxLength={100}
                                  autoFocus
                                  className="flex-1 bg-white dark:bg-[#141E19] border border-[#19422D] dark:border-[#6EE7A8] rounded-lg px-3 py-1.5 text-sm text-[#142018] dark:text-[#ECF2EE] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  disabled={isSaving || !editCategoryName.trim()}
                                  onClick={() => handleSaveCategoryEdit(cat)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#19422D] dark:bg-[#2B6E4B] text-white text-xs font-medium hover:bg-[#133523] disabled:opacity-40 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCategoryId(null)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] text-xs font-medium text-[#5A665E] dark:text-[#98A89E] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {CATEGORY_COLORS.map((colorOpt) => {
                                  const isSelected = editCategoryColor === colorOpt.name;
                                  return (
                                    <button
                                      key={colorOpt.name}
                                      type="button"
                                      onClick={() => setEditCategoryColor(colorOpt.name)}
                                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                                        isSelected
                                          ? `${colorOpt.bg} ring-2 ring-[#19422D]/25 dark:ring-[#6EE7A8]/30 font-semibold`
                                          : 'bg-white dark:bg-[#141E19] border-[#DCE0D5] dark:border-[#2B3B31] text-[#5A665E] dark:text-[#98A89E]'
                                      }`}
                                    >
                                      <span className={`w-2.5 h-2.5 rounded-full ${colorOpt.swatch}`} />
                                      <span>{colorOpt.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2.5">
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div
                                  {...(canReorder ? categoryReorder.getGripProps(cat.id) : {})}
                                  className={`p-1.5 -ml-1 rounded-lg shrink-0 touch-none ${
                                    canReorder
                                      ? 'text-[#8A968E] hover:text-[#142018] dark:text-[#6B7C71] dark:hover:text-[#ECF2EE] cursor-grab active:cursor-grabbing'
                                      : 'text-[#D0D5C8] dark:text-[#2B3B31] cursor-default'
                                  }`}
                                  title={canReorder ? 'Drag or long-press to reorder' : undefined}
                                >
                                  <GripVertical className="w-4 h-4" />
                                </div>

                                <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                                  <span
                                    className={`text-xs font-medium px-2.5 py-0.5 rounded-md border truncate max-w-[200px] sm:max-w-xs ${getCategoryBadgeStyle(
                                      cat.name,
                                      cat.color
                                    )}`}
                                  >
                                    {cat.name}
                                  </span>
                                  {cat.color && (
                                    <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                                      {cat.color}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {isConfirmingDel ? (
                                  <div className="flex items-center gap-1.5 bg-[#FDECEA] dark:bg-[#451618] px-2.5 py-1 rounded-lg border border-[#F5C6C3] dark:border-[#6B2326]">
                                    <span className="text-xs font-medium text-[#9E1C1C] dark:text-[#FCA5A5]">
                                      Delete?
                                    </span>
                                    <button
                                      type="button"
                                      disabled={deletingCategoryId === cat.id}
                                      onClick={() => handleDeleteCategoryItem(cat.id)}
                                      className="px-2 py-0.5 rounded bg-[#C62828] text-white text-xs font-medium hover:bg-[#A61E1E] cursor-pointer"
                                    >
                                      {deletingCategoryId === cat.id ? '...' : 'Yes'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCategoryId(null)}
                                      className="px-2 py-0.5 rounded bg-white dark:bg-[#17221C] text-[#5A665E] dark:text-[#98A89E] text-xs font-medium border border-[#DCE0D5] dark:border-[#2B3B31] cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEditCategory(cat)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] transition-colors cursor-pointer"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCategoryId(cat.id)}
                                      className="p-1.5 rounded-lg text-[#5A665E] hover:text-[#C62828] hover:bg-[#FDECEA] dark:text-[#98A89E] dark:hover:text-[#F87171] dark:hover:bg-[#451618] transition-colors cursor-pointer"
                                      title={`Delete "${cat.name}"`}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          ) : (
            /* TO-DO TAB */
            <div className="flex flex-col gap-5">
              {/* Section Heading Preference */}
              <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="flex-1 flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#3C4A40] dark:text-[#B4C4BA]">
                    To-Do Section Title
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      defaultValue={todoFieldConfig.label}
                      key={todoFieldConfig.label}
                      onBlur={(e) => {
                        if (e.target.value.trim() !== todoFieldConfig.label) {
                          handleUpdateTodoSectionLabel(e.target.value);
                        }
                      }}
                      maxLength={100}
                      placeholder="To-Do"
                      className="flex-1 max-w-xs bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-sm text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-[#142018] dark:text-[#ECF2EE] cursor-pointer py-2">
                  <input
                    type="checkbox"
                    checked={todoFieldConfig.visible}
                    onChange={() => handleToggleBuiltInVisible(todoFieldConfig)}
                    className="w-4 h-4 accent-[#19422D] dark:accent-[#6EE7A8] cursor-pointer"
                  />
                  <span>Show To-Do section in Content form</span>
                </label>
              </section>

              {/* Default To-Do Items Builder */}
              <section className="bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-[#ECEEE7] dark:border-[#26362C] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                      To-Do Items & Defaults
                    </h2>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5 tabular-nums">
                      {defaultTodoCount} default on new content · {sortedTodos.length} total items · Drag grip (or long-tap on mobile) to reorder
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetTodoDefaults}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset defaults</span>
                  </button>
                </div>

                {/* Add new To-Do item bar */}
                <div className="p-4 sm:px-5 bg-[#F9FAF6] dark:bg-[#141E19] border-b border-[#ECEEE7] dark:border-[#26362C] flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTodoLabel}
                      onChange={(e) => setNewTodoLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTodoPreset();
                        }
                      }}
                      maxLength={200}
                      placeholder="Add To-Do item (e.g. Export 1080p, Publish to TikTok, Add captions)..."
                      className="flex-1 bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3.5 py-2 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                    />
                    <Button
                      type="button"
                      variant="filled"
                      size="md"
                      icon={<Plus className="w-4 h-4" />}
                      onClick={handleAddTodoPreset}
                      disabled={!newTodoLabel.trim() || isSaving}
                    >
                      Add
                    </Button>
                  </div>

                  {/* Optional Field Reveal & Rule for New To-Do */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E]">
                      Field when checked:
                    </span>
                    <select
                      value={newTodoLinkedField}
                      onChange={(e) => {
                        setNewTodoLinkedField(e.target.value);
                        if (!e.target.value) setNewTodoLinkedRequired(false);
                      }}
                      className="bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-2.5 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8]"
                    >
                      <option value="">No field (checkbox only)</option>
                      <optgroup label="Built-in Fields">
                        {linkableFieldOptions.builtIns.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </optgroup>
                      {linkableFieldOptions.customs.length > 0 && (
                        <optgroup label="Custom Fields">
                          {linkableFieldOptions.customs.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>

                    {newTodoLinkedField && (
                      <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EAECE4] dark:bg-[#1D2B23] border border-[#DCE0D5] dark:border-[#2B3B31]">
                        <button
                          type="button"
                          onClick={() => setNewTodoLinkedRequired(false)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            !newTodoLinkedRequired
                              ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                              : 'text-[#5A665E] dark:text-[#98A89E]'
                          }`}
                        >
                          Optional
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewTodoLinkedRequired(true)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            newTodoLinkedRequired
                              ? 'bg-white dark:bg-[#233329] text-[#C62828] dark:text-[#FCA5A5] shadow-xs font-semibold'
                              : 'text-[#5A665E] dark:text-[#98A89E]'
                          }`}
                        >
                          Required
                        </button>
                      </div>
                    )}
                  </div>

                  <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                    Items toggled as <strong>Default</strong> are added automatically when creating new content. Linking a field reveals it beneath the To-Do item when checked.
                  </span>
                </div>

                {sortedTodos.length === 0 ? (
                  <div className="py-10 px-6 text-center flex flex-col items-center gap-2">
                    <ListTodo className="w-6 h-6 text-[#8A968E] dark:text-[#6B7C71]" />
                    <p className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE]">
                      No To-Do items configured
                    </p>
                    <p className="text-xs text-[#5A665E] dark:text-[#98A89E] max-w-sm">
                      New content items will start with an empty To-Do list until you add items above.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                    {todoReorder.orderedItems.map((todo, idx) => {
                      const isEditingThis = editingTodoId === todo.id;
                      const isDragged = todoReorder.draggingId === todo.id;
                      const canReorder = sortedTodos.length > 1 && !isEditingThis;
                      const linkedKey = todo.linkedFieldKey || '';

                      return (
                        <div
                          key={todo.id}
                          {...todoReorder.getRowProps(todo.id)}
                          className={`px-3 sm:px-5 py-3.5 flex flex-col gap-2.5 transition-all select-none ${
                            isDragged
                              ? 'bg-[#EEF5EC] dark:bg-[#1E3328] ring-2 ring-[#19422D] dark:ring-[#6EE7A8] shadow-md relative z-10'
                              : 'bg-white dark:bg-[#17221C] hover:bg-[#F9FAF6] dark:hover:bg-[#1C2921]'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div
                                {...(canReorder ? todoReorder.getGripProps(todo.id) : {})}
                                className={`p-1.5 -ml-1 rounded-lg shrink-0 touch-none ${
                                  canReorder
                                    ? 'text-[#8A968E] hover:text-[#142018] dark:text-[#6B7C71] dark:hover:text-[#ECF2EE] cursor-grab active:cursor-grabbing'
                                    : 'text-[#D0D5C8] dark:text-[#2B3B31] cursor-default'
                                }`}
                                title={canReorder ? 'Drag or long-press to reorder' : undefined}
                              >
                                <GripVertical className="w-4 h-4" />
                              </div>

                              <span className="text-xs font-mono text-[#5A665E] dark:text-[#98A89E] w-4 text-right tabular-nums shrink-0">
                                {idx + 1}.
                              </span>

                              {isEditingThis ? (
                                <input
                                  type="text"
                                  value={editingTodoLabel}
                                  onChange={(e) => setEditingTodoLabel(e.target.value)}
                                  onBlur={() => handleSaveTodoEdit(todo.id)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveTodoEdit(todo.id);
                                    } else if (e.key === 'Escape') {
                                      setEditingTodoId(null);
                                    }
                                  }}
                                  maxLength={200}
                                  autoFocus
                                  className="flex-1 bg-white dark:bg-[#141E19] border border-[#19422D] dark:border-[#6EE7A8] rounded-lg px-3 py-1.5 text-sm text-[#142018] dark:text-[#ECF2EE] focus:outline-none"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTodoId(todo.id);
                                    setEditingTodoLabel(todo.label);
                                  }}
                                  className="text-left text-sm font-medium text-[#142018] dark:text-[#ECF2EE] hover:text-[#19422D] dark:hover:text-[#6EE7A8] truncate cursor-pointer flex-1"
                                  title="Click to rename"
                                >
                                  {todo.label}
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] bg-[#F9FAF6] dark:bg-[#141E19] cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={todo.isDefault}
                                  onChange={() => handleToggleTodoDefault(todo.id)}
                                  className="w-3.5 h-3.5 accent-[#19422D] dark:accent-[#6EE7A8] cursor-pointer"
                                />
                                <span
                                  className={`text-xs font-medium ${
                                    todo.isDefault
                                      ? 'text-[#19422D] dark:text-[#6EE7A8]'
                                      : 'text-[#5A665E] dark:text-[#98A89E]'
                                  }`}
                                >
                                  Default
                                </span>
                              </label>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTodoId(todo.id);
                                  setEditingTodoLabel(todo.label);
                                }}
                                className="p-1.5 rounded-lg text-[#5A665E] hover:text-[#142018] hover:bg-[#ECEEE7] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] dark:hover:bg-[#233329] cursor-pointer"
                                title="Rename item"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteTodoPreset(todo.id)}
                                disabled={isSaving}
                                className="p-1.5 rounded-lg text-[#5A665E] hover:text-[#C62828] hover:bg-[#FDECEA] dark:text-[#98A89E] dark:hover:text-[#F87171] dark:hover:bg-[#451618] transition-colors cursor-pointer"
                                title="Remove To-Do item"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Linked Field Config Row */}
                          <div className="pl-7 sm:pl-12 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-medium text-[#5A665E] dark:text-[#98A89E]">
                              Field after check:
                            </span>

                            <select
                              value={linkedKey}
                              disabled={isSaving}
                              onChange={(e) =>
                                handleSetTodoLinkedField(todo.id, e.target.value || null)
                              }
                              className="bg-[#F9FAF6] dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-2.5 py-1 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] max-w-full"
                            >
                              <option value="">No field (checkbox only)</option>
                              <optgroup label="Built-in Fields">
                                {linkableFieldOptions.builtIns.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </optgroup>
                              {linkableFieldOptions.customs.length > 0 && (
                                <optgroup label="Custom Fields">
                                  {linkableFieldOptions.customs.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>

                            {linkedKey && (
                              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EAECE4] dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31]">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSetTodoLinkedRequired(todo.id, false)}
                                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                    !todo.linkedFieldRequired
                                      ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                                      : 'text-[#5A665E] dark:text-[#98A89E]'
                                  }`}
                                >
                                  Optional
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSetTodoLinkedRequired(todo.id, true)}
                                  className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                    todo.linkedFieldRequired
                                      ? 'bg-white dark:bg-[#233329] text-[#C62828] dark:text-[#FCA5A5] shadow-xs font-semibold'
                                      : 'text-[#5A665E] dark:text-[#98A89E]'
                                  }`}
                                >
                                  Required
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* Mobile Floating Action Button for New Custom Field */}
      {viewMode === 'overview' && activeTab === 'fields' && (
        <div className="md:hidden">
          <FloatingActionButton
            icon={<Plus className="w-5 h-5" />}
            label="New Custom Field"
            onClick={openCreateCustomForm}
            className="!bottom-6"
          />
        </div>
      )}
    </div>
  );
};
