import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Folder,
  Plus,
  Search,
  LayoutGrid,
  List as ListIcon,
  X,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { subscribeUserFiles, subscribeUserCategories } from '../../../lib/firestore';
import { FileItem, CategoryItem } from '../../../types/files';
import { Button, FloatingActionButton } from '../../../components/ui/Buttons';
import { EmptyState } from '../../../components/ui/EmptyState';
import { FileCard } from '../components/FileCard';
import { FileListItem } from '../components/FileListItem';

const VIEW_MODE_STORAGE_KEY = 'content_scheduler_files_view_mode';

export const FilesListPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {}
  }, [viewMode]);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const unsubFiles = subscribeUserFiles(
      user.uid,
      (items) => {
        setFiles(items);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching files:', err);
        setLoading(false);
      }
    );

    const unsubCategories = subscribeUserCategories(
      user.uid,
      (cats) => {
        setCategories(cats);
      },
      (err) => {
        console.error('Error fetching categories:', err);
      }
    );

    return () => {
      unsubFiles();
      unsubCategories();
    };
  }, [user]);

  const filteredFiles = useMemo(() => {
    return files.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase().trim());

      const matchesCategory =
        selectedCategory === 'all' ||
        item.category === selectedCategory ||
        (item.categories && item.categories.includes(selectedCategory));

      return matchesSearch && matchesCategory;
    });
  }, [files, searchQuery, selectedCategory]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
  };

  const hasActiveFilters = searchQuery.trim() !== '' || selectedCategory !== 'all';

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <header className="flex items-start sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
            Files
          </h1>
          <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
            Organize Alight Motion links, creator profiles, and reference assets.
          </p>
        </div>

        <Button
          variant="filled"
          size="md"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => navigate('/files/new')}
          className="hidden md:inline-flex"
        >
          Add File
        </Button>
      </header>

      {/* Line 1: Search Input */}
      <div className="relative w-full mb-3">
        <Search className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search references by title..."
          className="w-full pl-9 pr-9 py-2 bg-white dark:bg-[#17221C] rounded-lg border border-[#DCE0D5] dark:border-[#2B3B31] text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] dark:placeholder:text-[#6B7C71] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] transition-colors cursor-pointer"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Line 2: Category filter & Grid/List toggle on one line below search */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className={`appearance-none pl-3 pr-8 py-2 rounded-lg text-xs font-medium border focus:outline-none transition-colors cursor-pointer ${
                selectedCategory !== 'all'
                  ? 'bg-[#E9F1E5] border-[#C4D6BC] text-[#19422D] dark:bg-[#1D3E2C] dark:border-[#2E5B42] dark:text-[#C7F5DA]'
                  : 'bg-white dark:bg-[#17221C] border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE]'
              }`}
            >
              <option value="all">All Categories ({files.length})</option>
              {categories.map((cat) => {
                const count = files.filter(
                  (f) => f.category === cat.name || (f.categories && f.categories.includes(cat.name))
                ).length;
                return (
                  <option key={cat.id || cat.name} value={cat.name}>
                    {cat.name} ({count})
                  </option>
                );
              })}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#5A665E] dark:text-[#98A89E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline px-2 py-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Grid / List Segmented Toggle */}
        <div className="flex items-center p-1 rounded-lg bg-[#EAECE4] dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#28362D] select-none">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-1.5 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
            }`}
            title="Grid view"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-1.5 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white dark:bg-[#233329] text-[#142018] dark:text-[#ECF2EE] shadow-xs font-semibold'
                : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
            }`}
            title="List view"
          >
            <ListIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">List</span>
          </button>
        </div>
      </div>

      {/* Main Files Display */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 gap-3 text-center">
          <div className="w-7 h-7 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">Loading reference files...</span>
        </div>
      ) : files.length === 0 ? (
        <EmptyState
          icon={<Folder className="w-6 h-6" />}
          title="No reference files yet"
          description="Keep your Alight Motion project links, creator profiles, presets, and production assets organized in one place for fast access when creating content."
          actionLabel="Add Your First Reference"
          onAction={() => navigate('/files/new')}
          hideActionOnMobile={true}
        />
      ) : filteredFiles.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matching references found"
          description="Try adjusting your search terms or category filter to view saved items."
          actionLabel="Clear Filters"
          onAction={clearFilters}
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 animate-in fade-in duration-200">
          {filteredFiles.map((file) => {
            const catName = file.category || (file.categories && file.categories[0]);
            const catColor = categories.find((c) => c.name === catName)?.color;
            return (
              <FileCard
                key={file.id}
                item={file}
                categoryColor={catColor}
                onClick={() => navigate(`/files/${file.id}`)}
              />
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] divide-y divide-[#ECEEE7] dark:divide-[#26362C] overflow-hidden shadow-xs animate-in fade-in duration-200">
          {filteredFiles.map((file) => (
            <FileListItem
              key={file.id}
              item={file}
              onClick={() => navigate(`/files/${file.id}`)}
            />
          ))}
        </div>
      )}

      {/* Mobile Floating Action Button */}
      <div className="md:hidden">
        <FloatingActionButton
          icon={<Plus className="w-5 h-5" />}
          label="Add File"
          onClick={() => navigate('/files/new')}
        />
      </div>
    </div>
  );
};
