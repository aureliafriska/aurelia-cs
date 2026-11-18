export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'link'
  | 'links'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'checkboxes'
  | 'number'
  | 'date';

export type CustomFieldValue = string | string[] | boolean | number | null | undefined;

export interface CustomFieldDefinition {
  id: string;
  ownerId: string;
  label: string;
  type: CustomFieldType;
  placeholder?: string;
  helperText?: string;
  options?: string[];
  required?: boolean;
  showInList?: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export type CustomFieldFormData = Omit<
  CustomFieldDefinition,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
>;

export interface CustomFieldTypeMeta {
  type: CustomFieldType;
  label: string;
  description: string;
  hasOptions: boolean;
  supportsPlaceholder: boolean;
}

export const CUSTOM_FIELD_TYPES: CustomFieldTypeMeta[] = [
  {
    type: 'text',
    label: 'Short Text',
    description: 'Single-line text input',
    hasOptions: false,
    supportsPlaceholder: true,
  },
  {
    type: 'textarea',
    label: 'Long Text',
    description: 'Multi-line notes or copy',
    hasOptions: false,
    supportsPlaceholder: true,
  },
  {
    type: 'link',
    label: 'Single Link',
    description: 'URL field with open button',
    hasOptions: false,
    supportsPlaceholder: true,
  },
  {
    type: 'links',
    label: 'Multiple Links',
    description: 'Dynamic list of URLs',
    hasOptions: false,
    supportsPlaceholder: true,
  },
  {
    type: 'select',
    label: 'Dropdown Select',
    description: 'Pick one option from menu',
    hasOptions: true,
    supportsPlaceholder: false,
  },
  {
    type: 'radio',
    label: 'Radio Group',
    description: 'Pick one visible choice',
    hasOptions: true,
    supportsPlaceholder: false,
  },
  {
    type: 'checkbox',
    label: 'Checkbox',
    description: 'Single Yes / No toggle',
    hasOptions: false,
    supportsPlaceholder: false,
  },
  {
    type: 'checkboxes',
    label: 'Multi-Select',
    description: 'Check multiple options',
    hasOptions: true,
    supportsPlaceholder: false,
  },
  {
    type: 'number',
    label: 'Number',
    description: 'Numeric value or count',
    hasOptions: false,
    supportsPlaceholder: true,
  },
  {
    type: 'date',
    label: 'Date',
    description: 'Calendar date picker',
    hasOptions: false,
    supportsPlaceholder: false,
  },
];

export function getCustomFieldTypeMeta(type: CustomFieldType): CustomFieldTypeMeta {
  return (
    CUSTOM_FIELD_TYPES.find((t) => t.type === type) || {
      type: 'text',
      label: 'Short Text',
      description: 'Single-line text input',
      hasOptions: false,
      supportsPlaceholder: true,
    }
  );
}
