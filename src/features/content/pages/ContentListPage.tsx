import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useSettings } from '../../../context/SettingsContext';
import {
  subscribeUserContent,
  subscribeUserCategories,
  subscribeUserCustomFields,
  subscribeContentFormSettings,
} from '../../../lib/firestore';
import { ContentItem, ContentStatus } from '../../../types/content';
import { CategoryItem, getCategoryBadgeStyle } from '../../../types/files';
import { CustomFieldDefinition } from '../../../types/customFields';
import {
  ContentFormSettings,
  createDefaultFormSettings,
  getBuiltInFieldMap,
} from '../../../types/formSettings';
import { StatusBadge, ChecklistProgress } from '../../../components/ui/Badges';
import { MediaPreview } from '../../../components/media/MediaPreview';
import { Button, FloatingActionButton } from '../../../components/ui/Buttons';
import { EmptyState } from '../../../components/ui/EmptyState';
import { formatDateTime } from '../../../lib/date';
import {
  Search,
  Plus,
  Filter,
  Layers,
  Calendar,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  X,
} from 'lucide-react';

export const ContentListPage: React.FC = () => {
  const { user } = useAuth();
  const { timezone } = useSettings();
  const navigate = useNavigate();

  const [items, setItems] = useState<ContentItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([]);
  const [formSettings, setFormSettings] = useState<ContentFormSettings>(() =>
    createDefaultFormSettings()
  );
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsubContent = subscribeUserContent(
      user.uid,
      (fetchedItems) => {
        setItems(fetchedItems);
        setLoading(false);
      },
      (err) => {
        console.error('Subscription error:', err);
        setLoading(false);
      }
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
      (settings) => setFormSettings(settings),
      () => {}
    );

    return () => {
      unsubContent();
      unsubCategories();
      unsubCustomFields();
      unsubFormSettings();
    };
  }, [user]);

  const filteredAndSortedItems = useMemo(() => {
    return items
      .filter((item) => {
        if (statusFilter !== 'all' && item.status !== statusFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && item.category !== categoryFilter) {
          return false;
        }
        if (searchQuery.trim() !== '') {
          const match = item.title.toLowerCase().includes(searchQuery.toLowerCase().trim());
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const statusOrder: Record<ContentStatus, number> = {
          scheduled: 1,
          live: 2,
          draft: 3,
        };

        if (statusOrder[a.status] !== statusOrder[b.status]) {
          return statusOrder[a.status] - statusOrder[b.status];
        }

        if (a.status === 'scheduled' && b.status === 'scheduled') {
          const dateA = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Infinity;
          const dateB = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Infinity;
          return dateA - dateB;
        }

        if (a.status === 'live' && b.status === 'live') {
          const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
          const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
          return dateB - dateA;
        }

        const updatedA = new Date(a.updatedAt || a.createdAt).getTime();
        const updatedB = new Date(b.updatedAt || b.createdAt).getTime();
        return updatedB - updatedA;
      });
  }, [items, statusFilter, categoryFilter, searchQuery]);

  const listFieldsToDisplay = useMemo(
    () => customFields.filter((f) => f.showInList),
    [customFields]
  );

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'all' || categoryFilter !== 'all';

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-start sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
            All content
          </h1>
          <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
            Track video concepts, To-Do tasks, and publishing schedules.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Fields & To-Do Settings Page Button */}
          <button
            type="button"
            onClick={() => navigate('/content/fields')}
            title="Form fields & To-Do settings"
            aria-label="Form fields & To-Do settings"
            className="relative w-10 h-10 rounded-lg bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#F3F5EF] dark:hover:bg-[#1E2C24] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {customFields.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#19422D] dark:bg-[#2B6E4B] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {customFields.length}
              </span>
            )}
          </button>

          <Button
            variant="filled"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/content/new')}
            className="hidden md:inline-flex"
          >
            Add content
          </Button>
        </div>
      </header>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 mb-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search content by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg pl-9 pr-8 py-2 text-sm text-[#142018] dark:text-[#ECF2EE] placeholder:text-[#8A968E] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] p-1 rounded cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div
          className={`grid ${
            categories.length > 0 ? 'grid-cols-2' : 'grid-cols-1'
          } sm:flex items-center gap-2`}
        >
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ContentStatus)}
              className={`w-full sm:w-auto appearance-none rounded-lg pl-3 pr-8 py-2 text-xs font-medium border focus:outline-none cursor-pointer transition-colors ${
                statusFilter !== 'all'
                  ? 'bg-[#E9F1E5] border-[#C4D6BC] text-[#19422D] dark:bg-[#1D3E2C] dark:border-[#2E5B42] dark:text-[#C7F5DA]'
                  : 'bg-white dark:bg-[#17221C] border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE]'
              }`}
            >
              <option value="all">All Status ({items.length})</option>
              <option value="scheduled">
                Scheduled ({items.filter((i) => i.status === 'scheduled').length})
              </option>
              <option value="draft">
                Draft ({items.filter((i) => i.status === 'draft').length})
              </option>
              <option value="live">
                Live ({items.filter((i) => i.status === 'live').length})
              </option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#5A665E] dark:text-[#98A89E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {categories.length > 0 && (
            <div className="relative">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className={`w-full sm:w-auto appearance-none rounded-lg pl-3 pr-8 py-2 text-xs font-medium border focus:outline-none cursor-pointer transition-colors ${
                  categoryFilter !== 'all'
                    ? 'bg-[#E9F1E5] border-[#C4D6BC] text-[#19422D] dark:bg-[#1D3E2C] dark:border-[#2E5B42] dark:text-[#C7F5DA]'
                    : 'bg-white dark:bg-[#17221C] border-[#DCE0D5] dark:border-[#2B3B31] text-[#142018] dark:text-[#ECF2EE]'
                }`}
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id || cat.name} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#5A665E] dark:text-[#98A89E] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}
        </div>
      </div>

      {/* Active filter summary line */}
      {hasActiveFilters && (
        <div className="flex items-center gap-2 text-xs text-[#5A665E] dark:text-[#98A89E] mb-4 flex-wrap">
          <span>Filtered view</span>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] font-medium cursor-pointer"
            >
              <span className="capitalize">{statusFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {categoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#C7F5DA] font-medium cursor-pointer"
            >
              <span>{categoryFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={clearFilters}
            className="text-[#19422D] dark:text-[#6EE7A8] underline hover:opacity-80 font-medium ml-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Content List Area */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 gap-3">
          <div className="w-7 h-7 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">Syncing content...</span>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-6 h-6" />}
          title="No content created yet"
          description="Start planning your videos and social posts. Create your first content item to organize your workflow across TikTok, YouTube, and Discord."
          actionLabel="Create First Content"
          onAction={() => navigate('/content/new')}
          hideActionOnMobile={true}
        />
      ) : filteredAndSortedItems.length === 0 ? (
        <EmptyState
          icon={<Filter className="w-6 h-6" />}
          title="No matching content found"
          description="No content items match your current filters. Try adjusting your search query or selected filters."
          actionLabel="Clear Filters"
          onAction={clearFilters}
        />
      ) : (
        (() => {
          const fieldMap = getBuiltInFieldMap(formSettings.builtInFields);
          const todoLabel = fieldMap.todo?.label || 'To-Do';
          const showCategoryInList = fieldMap.category?.showInList !== false;
          const showDescriptionInList = fieldMap.description?.showInList !== false;

          return (
            <div className="bg-white dark:bg-[#17221C] rounded-xl border border-[#E4E6DE] dark:border-[#28362D] overflow-hidden shadow-xs">
              {/* Card Header Bar */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#ECEEE7] dark:border-[#26362C] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                    Content list
                  </h2>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#F1F3EC] dark:bg-[#223027] text-[#455248] dark:text-[#B4C4BA] tabular-nums">
                    {filteredAndSortedItems.length}
                  </span>
                </div>
                <span className="text-xs text-[#5A665E] dark:text-[#98A89E] hidden sm:inline">
                  Sorted by schedule & status
                </span>
              </div>

              {/* Desktop Column Header */}
              <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-2.5 bg-[#F6F7F2] dark:bg-[#141E19] border-b border-[#ECEEE7] dark:border-[#26362C] text-[11px] font-semibold uppercase tracking-wider text-[#5A665E] dark:text-[#98A89E]">
                <div className="col-span-5">{fieldMap.title?.label || 'Title'}</div>
                <div className="col-span-3">Date & time</div>
                <div className="col-span-2">{todoLabel}</div>
                <div className="col-span-2 text-right">State</div>
              </div>

              {/* Rows */}
              <div className="divide-y divide-[#ECEEE7] dark:divide-[#26362C]">
                {filteredAndSortedItems.map((item) => {
                  const completedCount = item.checklist?.filter((t) => t.completed).length || 0;
                  const totalCount = item.checklist?.length || 0;

                  const relevantDate =
                    item.status === 'scheduled'
                      ? item.scheduledAt
                      : item.status === 'live'
                      ? item.publishedAt
                      : null;

                  const extraBuiltInSummaries: { label: string; value: string }[] = [];
                  if (fieldMap.sourceVtLink?.showInList && item.sourceVtLink) {
                    extraBuiltInSummaries.push({ label: fieldMap.sourceVtLink.label, value: 'Linked' });
                  }
                  if (fieldMap.creatorLink?.showInList && item.creatorLink) {
                    extraBuiltInSummaries.push({ label: fieldMap.creatorLink.label, value: item.creatorLink });
                  }
                  if (fieldMap.alightMotionLink?.showInList && item.alightMotionLink) {
                    extraBuiltInSummaries.push({ label: fieldMap.alightMotionLink.label, value: 'Linked' });
                  }
                  if (fieldMap.tiktokLink?.showInList && item.tiktokLink) {
                    extraBuiltInSummaries.push({ label: fieldMap.tiktokLink.label, value: 'Linked' });
                  }
                  if (fieldMap.youtubeLink?.showInList && item.youtubeLink) {
                    extraBuiltInSummaries.push({ label: fieldMap.youtubeLink.label, value: 'Linked' });
                  }
                  if (fieldMap.others?.showInList && item.others) {
                    extraBuiltInSummaries.push({ label: fieldMap.others.label, value: item.others });
                  }
                  if (fieldMap.notes?.showInList && item.notes) {
                    extraBuiltInSummaries.push({ label: fieldMap.notes.label, value: item.notes });
                  }

                  const visibleCustomSummaries = listFieldsToDisplay
                    .map((field) => {
                      const val = item.customFieldValues?.[field.id];
                      if (val === undefined || val === null || val === '') return null;
                      if (Array.isArray(val) && val.length === 0) return null;
                      const formatted = Array.isArray(val)
                        ? `${val.length} ${val.length === 1 ? 'item' : 'items'}`
                        : typeof val === 'boolean'
                        ? val
                          ? 'Yes'
                          : 'No'
                        : String(val);
                      return { label: field.label, value: formatted };
                    })
                    .filter(Boolean) as { label: string; value: string }[];

                  const mobileSummaryParts = [
                    ...(showDescriptionInList && item.description ? [item.description] : []),
                    ...extraBuiltInSummaries.map((b) => `${b.label}: ${b.value}`),
                    ...visibleCustomSummaries.map((c) => `${c.label}: ${c.value}`),
                  ];

                  return (
                    <div
                      key={item.id}
                      onClick={() => navigate(`/content/${item.id}`)}
                      className="hover:bg-[#F9FAF6] dark:hover:bg-[#1C2921] transition-colors cursor-pointer group"
                    >
                      {/* Mobile Clean Two-Tier Card Row */}
                      <div className="md:hidden p-4 flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <MediaPreview
                              tiktokLink={item.tiktokLink}
                              youtubeLink={item.youtubeLink}
                              size="compact"
                            />
                            <div className="min-w-0 flex-1">
                              <h3 className="text-[15px] font-semibold text-[#142018] dark:text-[#ECF2EE] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] leading-snug line-clamp-2 break-words">
                                {item.title}
                              </h3>
                              {mobileSummaryParts.length > 0 && (
                                <p className="text-xs text-[#5A665E] dark:text-[#98A89E] line-clamp-1 mt-1">
                                  {mobileSummaryParts.join(' · ')}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 pt-0.5">
                            <StatusBadge status={item.status} size="sm" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F1F3EC] dark:border-[#233229]">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap text-xs text-[#5A665E] dark:text-[#98A89E]">
                            {showCategoryInList && item.category && (
                              <span
                                className={`text-[11px] font-medium px-2 py-0.5 rounded-md border truncate max-w-[140px] ${getCategoryBadgeStyle(
                                  item.category,
                                  categories.find((c) => c.name === item.category)?.color
                                )}`}
                              >
                                {item.category}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 tabular-nums text-[11px] sm:text-xs">
                              <Calendar className="w-3.5 h-3.5 shrink-0 opacity-75" />
                              <span>
                                {relevantDate ? formatDateTime(relevantDate, timezone) : 'Unscheduled'}
                              </span>
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {totalCount > 0 && (
                              <ChecklistProgress
                                completed={completedCount}
                                total={totalCount}
                                size="sm"
                              />
                            )}
                            <ChevronRight className="w-4 h-4 text-[#8A968E] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] shrink-0" />
                          </div>
                        </div>
                      </div>

                      {/* Desktop 12-Column Row */}
                      <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-3.5 items-center">
                        {/* Title & Media Thumbnail */}
                        <div className="col-span-5 flex items-center gap-3 min-w-0">
                          <MediaPreview
                            tiktokLink={item.tiktokLink}
                            youtubeLink={item.youtubeLink}
                            size="compact"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <h3 className="text-sm font-semibold text-[#142018] dark:text-[#ECF2EE] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] transition-colors truncate">
                                {item.title}
                              </h3>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-[#5A665E] dark:text-[#98A89E] mt-0.5 flex-wrap">
                              {showCategoryInList && item.category && (
                                <span
                                  className={`text-[11px] font-medium px-1.5 py-0.2 rounded border ${getCategoryBadgeStyle(
                                    item.category,
                                    categories.find((c) => c.name === item.category)?.color
                                  )}`}
                                >
                                  {item.category}
                                </span>
                              )}
                              {showDescriptionInList && item.description && (
                                <span className="truncate max-w-[260px]">{item.description}</span>
                              )}
                              {extraBuiltInSummaries.map((bf, i) => (
                                <span key={`bi-${i}`} className="truncate max-w-[180px]">
                                  {bf.label}: {bf.value}
                                </span>
                              ))}
                              {visibleCustomSummaries.map((cf, i) => (
                                <span key={i} className="truncate max-w-[180px]">
                                  {cf.label}: {cf.value}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Date & Time */}
                        <div className="col-span-3 flex items-center gap-1.5 text-xs text-[#455248] dark:text-[#B4C4BA] tabular-nums">
                          {relevantDate ? (
                            <span>{formatDateTime(relevantDate, timezone)}</span>
                          ) : (
                            <span className="text-[#8A968E] dark:text-[#6B7C71]">No scheduled date</span>
                          )}
                        </div>

                        {/* To-Do Progress */}
                        <div className="col-span-2 flex items-center">
                          <ChecklistProgress completed={completedCount} total={totalCount} size="sm" />
                        </div>

                        {/* Status & Chevron */}
                        <div className="col-span-2 flex items-center justify-end gap-3">
                          <StatusBadge status={item.status} size="sm" />
                          <ChevronRight className="w-4 h-4 text-[#8A968E] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()
      )}

      {/* Mobile Floating Action Button */}
      <div className="md:hidden">
        <FloatingActionButton
          icon={<Plus className="w-5 h-5" />}
          label="Add Content"
          onClick={() => navigate('/content/new')}
        />
      </div>
    </div>
  );
};
