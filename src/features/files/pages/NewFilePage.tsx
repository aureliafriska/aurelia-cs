import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  createFileItem,
  subscribeUserCategories,
  createCategory,
  deleteCategory,
  subscribeUserFiles,
  subscribeUserContent,
} from '../../../lib/firestore';
import { FileFormData, CategoryItem } from '../../../types/files';
import { FileForm } from '../components/FileForm';

export const NewFilePage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [creatorSuggestions, setCreatorSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;

    const unsubCategories = subscribeUserCategories(
      user.uid,
      (cats) => setCategories(cats),
      (err) => console.error('Error loading categories:', err)
    );

    const knownCreators = new Set<string>();

    const unsubFiles = subscribeUserFiles(
      user.uid,
      (files) => {
        files.forEach((f) => {
          if (f.creatorLink && f.creatorLink.trim()) {
            knownCreators.add(f.creatorLink.trim());
          }
        });
        setCreatorSuggestions(Array.from(knownCreators));
      },
      () => {}
    );

    const unsubContent = subscribeUserContent(
      user.uid,
      (items) => {
        items.forEach((c) => {
          if (c.creatorLink && c.creatorLink.trim()) {
            knownCreators.add(c.creatorLink.trim());
          }
        });
        setCreatorSuggestions(Array.from(knownCreators));
      },
      () => {}
    );

    return () => {
      unsubCategories();
      unsubFiles();
      unsubContent();
    };
  }, [user]);

  const handleSubmit = async (data: FileFormData) => {
    if (!user) return;
    const created = await createFileItem(user.uid, data);
    navigate(`/files/${created.id}`);
  };

  const handleCreateCategory = async (name: string) => {
    if (!user) return;
    await createCategory(user.uid, name);
  };

  const handleDeleteCategory = async (id: string, _name: string) => {
    if (!user) return;
    await deleteCategory(user.uid, id);
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto w-full">
      <div className="mb-5">
        <button
          type="button"
          onClick={() => navigate('/files')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Files</span>
        </button>
      </div>

      <div className="mb-6">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#4F6354] dark:text-[#8FB49B] mb-1">
          <span className="w-3 h-[1.5px] bg-[#19422D] dark:bg-[#6EE7A8] inline-block" aria-hidden="true" />
          <span>Reference Library</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
          New reference
        </h1>
        <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
          Save Alight Motion presets, creator references, and production links.
        </p>
      </div>

      <FileForm
        availableCategories={categories}
        creatorSuggestions={creatorSuggestions}
        onSubmit={handleSubmit}
        onCancel={() => navigate('/files')}
        onCreateCategory={handleCreateCategory}
        onDeleteCategory={handleDeleteCategory}
      />
    </div>
  );
};
