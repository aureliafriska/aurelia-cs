import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { ContentItem, ContentFormData } from '../types/content';
import { UserProfile } from '../types/user';
import {
  FileItem,
  FileFormData,
  CategoryItem,
  DEFAULT_CATEGORY_NAMES,
  syncCategoryColorCache,
} from '../types/files';
import { CustomFieldDefinition, CustomFieldFormData } from '../types/customFields';
import {
  ContentFormSettings,
  BuiltInFieldConfig,
  TodoPresetItem,
  FORM_SETTINGS_SCHEMA_VERSION,
  mergeWithDefaultFormSettings,
} from '../types/formSettings';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Removes any undefined fields recursively to prevent Firestore 'Unsupported field value: undefined' errors
 */
export function sanitizeForFirestore<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) {
      continue;
    }
    if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      result[key] = sanitizeForFirestore(val);
    } else if (Array.isArray(val)) {
      result[key] = val.map((item) => {
        if (item !== null && typeof item === 'object' && !(item instanceof Date)) {
          return sanitizeForFirestore(item);
        }
        return item === undefined ? null : item;
      });
    } else {
      result[key] = val;
    }
  }
  return result;
}

// User Profile Operations
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const path = `users/${userId}`;
  try {
    const docRef = doc(db, 'users', userId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(userId: string, data: Partial<UserProfile>): Promise<void> {
  const path = `users/${userId}`;
  try {
    const docRef = doc(db, 'users', userId);
    const payload = sanitizeForFirestore({
      userId,
      ...data,
      updatedAt: new Date().toISOString(),
    });
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Content Items Operations
export function subscribeUserContent(
  userId: string,
  onUpdate: (items: ContentItem[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${userId}/contentItems`;
  const q = query(collection(db, 'users', userId, 'contentItems'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ContentItem[] = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() } as ContentItem);
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
      onError(error);
    }
  );
}

export async function getContentItem(userId: string, contentId: string): Promise<ContentItem | null> {
  const path = `users/${userId}/contentItems/${contentId}`;
  try {
    const docRef = doc(db, 'users', userId, 'contentItems', contentId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as ContentItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createContentItem(userId: string, itemData: ContentFormData): Promise<ContentItem> {
  const collectionPath = `users/${userId}/contentItems`;
  const contentId = `item-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const now = new Date().toISOString();

  const newItem: ContentItem = {
    ...itemData,
    title: itemData.title.trim().slice(0, 300),
    ...(itemData.sourceVtLink !== undefined
      ? { sourceVtLink: itemData.sourceVtLink.trim().slice(0, 2048) }
      : {}),
    checklist: Array.isArray(itemData.checklist) ? itemData.checklist.slice(0, 50) : [],
    id: contentId,
    ownerId: userId,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const docRef = doc(db, 'users', userId, 'contentItems', contentId);
    const sanitized = sanitizeForFirestore(newItem);
    await setDoc(docRef, sanitized);
    return newItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${collectionPath}/${contentId}`);
  }
}

export async function updateContentItem(
  userId: string,
  contentId: string,
  itemData: Partial<ContentFormData>
): Promise<void> {
  const path = `users/${userId}/contentItems/${contentId}`;
  const now = new Date().toISOString();
  try {
    const docRef = doc(db, 'users', userId, 'contentItems', contentId);
    const boundedData = {
      ...itemData,
      ...(itemData.title !== undefined ? { title: itemData.title.trim().slice(0, 300) } : {}),
      ...(itemData.sourceVtLink !== undefined
        ? { sourceVtLink: itemData.sourceVtLink.trim().slice(0, 2048) }
        : {}),
      ...(itemData.checklist !== undefined ? { checklist: itemData.checklist.slice(0, 50) } : {}),
    };
    const sanitized = sanitizeForFirestore({
      ...boundedData,
      updatedAt: now,
    });
    await updateDoc(docRef, sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContentItem(userId: string, contentId: string): Promise<void> {
  const path = `users/${userId}/contentItems/${contentId}`;
  try {
    const docRef = doc(db, 'users', userId, 'contentItems', contentId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleTaskCompletion(
  userId: string,
  contentId: string,
  currentChecklist: ContentItem['checklist'],
  taskId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${userId}/contentItems/${contentId}`;
  const updatedChecklist = currentChecklist.map((task) => {
    if (task.id === taskId) {
      return {
        ...task,
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      };
    }
    return task;
  });

  try {
    const docRef = doc(db, 'users', userId, 'contentItems', contentId);
    const sanitized = sanitizeForFirestore({
      checklist: updatedChecklist,
      updatedAt: new Date().toISOString(),
    });
    await updateDoc(docRef, sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==========================================
// File Reference Items Operations
// ==========================================

export function subscribeUserFiles(
  userId: string,
  onUpdate: (items: FileItem[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${userId}/fileItems`;
  const q = query(collection(db, 'users', userId, 'fileItems'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FileItem[] = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() } as FileItem);
      });
      // Sort most recently updated first
      items.sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
      onError(error);
    }
  );
}

export async function getFileItem(userId: string, fileId: string): Promise<FileItem | null> {
  const path = `users/${userId}/fileItems/${fileId}`;
  try {
    const docRef = doc(db, 'users', userId, 'fileItems', fileId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as FileItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createFileItem(userId: string, itemData: FileFormData): Promise<FileItem> {
  const collectionPath = `users/${userId}/fileItems`;
  const fileId = `file-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const now = new Date().toISOString();

  const category = (itemData.category || (itemData.categories && itemData.categories[0]) || '').trim().slice(0, 100);
  const categories = category
    ? [category]
    : Array.isArray(itemData.categories)
    ? itemData.categories.slice(0, 20)
    : [];

  const newItem: FileItem = {
    id: fileId,
    ownerId: userId,
    title: itemData.title.trim().slice(0, 300),
    category: category || undefined,
    categories,
    notes: itemData.notes?.trim().slice(0, 10000) || undefined,
    createdAt: now,
    updatedAt: now,
    ...(itemData.alightMotionLink?.trim() ? { alightMotionLink: itemData.alightMotionLink.trim().slice(0, 2048) } : {}),
    ...(itemData.creatorLink?.trim() ? { creatorLink: itemData.creatorLink.trim().slice(0, 2048) } : {}),
  };

  try {
    const docRef = doc(db, 'users', userId, 'fileItems', fileId);
    const sanitized = sanitizeForFirestore(newItem);
    await setDoc(docRef, sanitized);
    return newItem;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${collectionPath}/${fileId}`);
  }
}

export async function updateFileItem(
  userId: string,
  fileId: string,
  itemData: Partial<FileFormData>
): Promise<void> {
  const path = `users/${userId}/fileItems/${fileId}`;
  const now = new Date().toISOString();

  let category = itemData.category;
  let categories = itemData.categories;
  if (category !== undefined) {
    const cleanCat = category.trim().slice(0, 100);
    category = cleanCat;
    categories = cleanCat ? [cleanCat] : [];
  } else if (categories && categories.length > 0) {
    categories = categories.slice(0, 20);
    category = categories[0];
  }

  try {
    const docRef = doc(db, 'users', userId, 'fileItems', fileId);
    const sanitized = sanitizeForFirestore({
      ...itemData,
      ...(itemData.title !== undefined ? { title: itemData.title.trim().slice(0, 300) } : {}),
      ...(category !== undefined ? { category: category || '' } : {}),
      ...(categories !== undefined ? { categories } : {}),
      updatedAt: now,
    });
    await updateDoc(docRef, sanitized);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFileItem(userId: string, fileId: string): Promise<void> {
  const path = `users/${userId}/fileItems/${fileId}`;
  try {
    const docRef = doc(db, 'users', userId, 'fileItems', fileId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// Categories Operations
// ==========================================

export function subscribeUserCategories(
  userId: string,
  onUpdate: (items: CategoryItem[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${userId}/categories`;
  const q = query(collection(db, 'users', userId, 'categories'));

  return onSnapshot(
    q,
    async (snapshot) => {
      const items: CategoryItem[] = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() } as CategoryItem);
      });
      // Sort by custom order first, then alphabetically by name
      items.sort((a, b) => {
        const orderA = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
        const orderB = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return a.name.localeCompare(b.name);
      });

      // If user has zero categories yet, seed default categories
      if (items.length === 0 && snapshot.empty) {
        seedDefaultCategoriesIfEmpty(userId).catch(() => {});
      }

      syncCategoryColorCache(items);
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
      onError(error);
    }
  );
}

export async function createCategory(
  userId: string,
  name: string,
  color?: string,
  order?: number
): Promise<CategoryItem> {
  const cleanName = name.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('Category name is required');
  }
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  const categoryId = `cat-${slug || Date.now()}`.slice(0, 128);
  const path = `users/${userId}/categories/${categoryId}`;
  const now = new Date().toISOString();

  const item: CategoryItem = {
    id: categoryId,
    ownerId: userId,
    name: cleanName,
    createdAt: now,
    updatedAt: now,
    ...(color ? { color: color.slice(0, 64) } : {}),
    ...(typeof order === 'number' ? { order } : {}),
  };

  try {
    const docRef = doc(db, 'users', userId, 'categories', categoryId);
    await setDoc(docRef, sanitizeForFirestore(item), { merge: true });
    return item;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  updates: { name?: string; color?: string; order?: number },
  previousName?: string
): Promise<void> {
  const path = `users/${userId}/categories/${categoryId}`;
  const now = new Date().toISOString();
  const payload: Record<string, any> = { updatedAt: now };

  const cleanName = updates.name !== undefined ? updates.name.trim().slice(0, 100) : undefined;
  if (cleanName !== undefined) {
    if (!cleanName) throw new Error('Category name is required');
    payload.name = cleanName;
  }
  if (updates.color !== undefined) {
    payload.color = updates.color.slice(0, 64);
  }
  if (updates.order !== undefined) {
    payload.order = updates.order;
  }

  try {
    const docRef = doc(db, 'users', userId, 'categories', categoryId);
    await updateDoc(docRef, sanitizeForFirestore(payload));

    // Propagate rename to matching contentItems and fileItems
    if (cleanName && previousName && cleanName !== previousName) {
      const [contentSnap, fileSnap] = await Promise.all([
        getDocs(collection(db, 'users', userId, 'contentItems')),
        getDocs(collection(db, 'users', userId, 'fileItems')),
      ]);

      const propagateOps: Promise<void>[] = [];
      contentSnap.forEach((d) => {
        const data = d.data();
        if (data.category === previousName) {
          propagateOps.push(
            updateDoc(doc(db, 'users', userId, 'contentItems', d.id), {
              category: cleanName,
              updatedAt: now,
            })
          );
        }
      });

      fileSnap.forEach((d) => {
        const data = d.data();
        const hasCat = data.category === previousName;
        const arr: string[] = Array.isArray(data.categories) ? data.categories : [];
        const hasInArr = arr.includes(previousName);
        if (hasCat || hasInArr) {
          const nextArr = arr.map((c) => (c === previousName ? cleanName : c)).slice(0, 20);
          propagateOps.push(
            updateDoc(doc(db, 'users', userId, 'fileItems', d.id), {
              ...(hasCat ? { category: cleanName } : {}),
              ...(hasInArr ? { categories: nextArr } : {}),
              updatedAt: now,
            })
          );
        }
      });

      if (propagateOps.length > 0) {
        await Promise.all(propagateOps);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reorderCategories(
  userId: string,
  orderedCategories: CategoryItem[]
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await Promise.all(
      orderedCategories.map((cat, idx) =>
        updateDoc(doc(db, 'users', userId, 'categories', cat.id), {
          order: idx,
          updatedAt: now,
        })
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}/categories`);
  }
}

export async function deleteCategory(userId: string, categoryId: string): Promise<void> {
  const path = `users/${userId}/categories/${categoryId}`;
  try {
    const docRef = doc(db, 'users', userId, 'categories', categoryId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultCategoriesIfEmpty(userId: string): Promise<void> {
  try {
    const colRef = collection(db, 'users', userId, 'categories');
    const snap = await getDocs(colRef);
    if (snap.empty) {
      for (let i = 0; i < DEFAULT_CATEGORY_NAMES.length; i++) {
        await createCategory(userId, DEFAULT_CATEGORY_NAMES[i], undefined, i);
      }
    }
  } catch (error) {
    // Non-fatal, fallback to local defaults if permission or network issue
    console.warn('Could not auto-seed default categories:', error);
  }
}

// ==========================================
// Custom Fields Operations
// ==========================================

export function subscribeUserCustomFields(
  userId: string,
  onUpdate: (fields: CustomFieldDefinition[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${userId}/customFields`;
  const q = query(collection(db, 'users', userId, 'customFields'));

  return onSnapshot(
    q,
    (snapshot) => {
      const fields: CustomFieldDefinition[] = [];
      snapshot.forEach((d) => {
        fields.push({ id: d.id, ...d.data() } as CustomFieldDefinition);
      });
      fields.sort((a, b) => {
        const orderDiff = (a.order ?? 0) - (b.order ?? 0);
        if (orderDiff !== 0) return orderDiff;
        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
      });
      onUpdate(fields);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
      onError(error);
    }
  );
}

export async function createCustomField(
  userId: string,
  fieldData: CustomFieldFormData
): Promise<CustomFieldDefinition> {
  const fieldId = `field-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const path = `users/${userId}/customFields/${fieldId}`;
  const now = new Date().toISOString();

  const cleanOptions = fieldData.options
    ?.map((o) => o.trim())
    .filter((o) => o.length > 0);

  const newField: CustomFieldDefinition = {
    id: fieldId,
    ownerId: userId,
    label: fieldData.label.trim().slice(0, 100),
    type: fieldData.type,
    order: typeof fieldData.order === 'number' ? fieldData.order : 0,
    required: Boolean(fieldData.required),
    showInList: Boolean(fieldData.showInList),
    createdAt: now,
    updatedAt: now,
    ...(fieldData.placeholder?.trim()
      ? { placeholder: fieldData.placeholder.trim().slice(0, 200) }
      : {}),
    ...(fieldData.helperText?.trim()
      ? { helperText: fieldData.helperText.trim().slice(0, 300) }
      : {}),
    ...(cleanOptions && cleanOptions.length > 0 ? { options: cleanOptions.slice(0, 50) } : {}),
  };

  try {
    const docRef = doc(db, 'users', userId, 'customFields', fieldId);
    await setDoc(docRef, sanitizeForFirestore(newField));
    return newField;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomField(
  userId: string,
  fieldId: string,
  fieldData: Partial<CustomFieldFormData>
): Promise<void> {
  const path = `users/${userId}/customFields/${fieldId}`;
  const now = new Date().toISOString();

  const payload: Record<string, any> = {
    updatedAt: now,
  };

  if (fieldData.label !== undefined) payload.label = fieldData.label.trim().slice(0, 100);
  if (fieldData.type !== undefined) payload.type = fieldData.type;
  if (fieldData.order !== undefined) payload.order = fieldData.order;
  if (fieldData.required !== undefined) payload.required = Boolean(fieldData.required);
  if (fieldData.showInList !== undefined) payload.showInList = Boolean(fieldData.showInList);
  if (fieldData.placeholder !== undefined) payload.placeholder = fieldData.placeholder.trim().slice(0, 200);
  if (fieldData.helperText !== undefined) payload.helperText = fieldData.helperText.trim().slice(0, 300);
  if (fieldData.options !== undefined) {
    payload.options = fieldData.options
      .map((o) => o.trim())
      .filter((o) => o.length > 0)
      .slice(0, 50);
  }

  try {
    const docRef = doc(db, 'users', userId, 'customFields', fieldId);
    await updateDoc(docRef, sanitizeForFirestore(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomField(userId: string, fieldId: string): Promise<void> {
  const path = `users/${userId}/customFields/${fieldId}`;
  try {
    const docRef = doc(db, 'users', userId, 'customFields', fieldId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==========================================
// Content Form Settings (Built-in Fields & To-Do Defaults)
// ==========================================

export function subscribeContentFormSettings(
  userId: string,
  onUpdate: (settings: ContentFormSettings) => void,
  onError?: (err: Error) => void
) {
  const path = `users/${userId}/formSettings/content`;
  const docRef = doc(db, 'users', userId, 'formSettings', 'content');

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate(mergeWithDefaultFormSettings(null, userId));
        return;
      }
      const data = snapshot.data() as Partial<ContentFormSettings>;
      onUpdate(mergeWithDefaultFormSettings(data, userId));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
      onError?.(error);
    }
  );
}

export async function saveContentFormSettings(
  userId: string,
  builtInFields: BuiltInFieldConfig[],
  todoPresets: TodoPresetItem[]
): Promise<void> {
  const path = `users/${userId}/formSettings/content`;
  const now = new Date().toISOString();

  const sanitizedFields = builtInFields.slice(0, 30).map((f, idx) => ({
    ...f,
    label: f.label.trim().slice(0, 100) || f.key,
    placeholder: f.placeholder ? f.placeholder.trim().slice(0, 200) : '',
    helperText: f.helperText ? f.helperText.trim().slice(0, 300) : '',
    order: typeof f.order === 'number' ? f.order : idx,
  }));

  const sanitizedTodos = todoPresets
    .filter((t) => t.label.trim().length > 0)
    .slice(0, 50)
    .map((t, idx) => ({
      id: t.id || `todo-preset-${Date.now()}-${idx}`,
      label: t.label.trim().slice(0, 200),
      isDefault: Boolean(t.isDefault),
      order: idx,
      linkedFieldKey: t.linkedFieldKey ? String(t.linkedFieldKey).slice(0, 140) : null,
      linkedFieldRequired: Boolean(t.linkedFieldRequired),
    }));

  const payload: ContentFormSettings = {
    id: 'content',
    ownerId: userId,
    schemaVersion: FORM_SETTINGS_SCHEMA_VERSION,
    builtInFields: sanitizedFields,
    todoPresets: sanitizedTodos,
    updatedAt: now,
  };

  try {
    const docRef = doc(db, 'users', userId, 'formSettings', 'content');
    await setDoc(docRef, sanitizeForFirestore(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
