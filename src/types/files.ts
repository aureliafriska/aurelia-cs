export interface FileItem {
  id: string;
  ownerId: string;
  title: string;
  alightMotionLink?: string;
  creatorLink?: string;
  category?: string;
  categories: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type FileFormData = {
  title: string;
  alightMotionLink?: string;
  creatorLink?: string;
  category?: string;
  categories?: string[];
  notes?: string;
};

export interface CategoryItem {
  id: string;
  ownerId: string;
  name: string;
  color?: string;
  order?: number;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_CATEGORY_NAMES = [
  'Motion Graphics',
  'Transitions',
  'Color Grading',
  'Presets',
  'Audio & SFX',
  'Templates',
  'Inspiration',
];

export const CATEGORY_COLORS = [
  {
    name: 'Forest',
    swatch: 'bg-[#19422D] dark:bg-[#4ADE80]',
    bg: 'bg-[#E9F1E5] text-[#19422D] border-[#C8DBC0] dark:bg-[#1E3A2A] dark:text-[#A7E3B8] dark:border-[#2E543E]',
  },
  {
    name: 'Sky',
    swatch: 'bg-[#22508C] dark:bg-[#60A5FA]',
    bg: 'bg-[#EBF2FB] text-[#22508C] border-[#C9DCF5] dark:bg-[#192D47] dark:text-[#93C5FD] dark:border-[#28466E]',
  },
  {
    name: 'Amber',
    swatch: 'bg-[#B45309] dark:bg-[#FBBF24]',
    bg: 'bg-[#FCF3DE] text-[#8F5C00] border-[#F0DCAA] dark:bg-[#3A2B12] dark:text-[#FCD34D] dark:border-[#59421B]',
  },
  {
    name: 'Rose',
    swatch: 'bg-[#9B2C42] dark:bg-[#FB7185]',
    bg: 'bg-[#FBECEF] text-[#9B2C42] border-[#F1CAD3] dark:bg-[#3F1A24] dark:text-[#FDA4AF] dark:border-[#632838]',
  },
  {
    name: 'Teal',
    swatch: 'bg-[#0F766E] dark:bg-[#2DD4BF]',
    bg: 'bg-[#E6F4F1] text-[#115E59] border-[#BEE3DC] dark:bg-[#143734] dark:text-[#5EEAD4] dark:border-[#21544F]',
  },
  {
    name: 'Indigo',
    swatch: 'bg-[#3B448F] dark:bg-[#818CF8]',
    bg: 'bg-[#EEF0FB] text-[#3B448F] border-[#CFD5F4] dark:bg-[#23274D] dark:text-[#A5B4FC] dark:border-[#373D75]',
  },
  {
    name: 'Stone',
    swatch: 'bg-[#5A665E] dark:bg-[#9CA3AF]',
    bg: 'bg-[#F0F1EC] text-[#455048] border-[#DCE0D5] dark:bg-[#222B25] dark:text-[#CBD5CE] dark:border-[#344239]',
  },
];

const categoryColorCache = new Map<string, string>();

export function syncCategoryColorCache(categories: CategoryItem[]) {
  categoryColorCache.clear();
  for (const cat of categories) {
    if (cat.name && cat.color) {
      categoryColorCache.set(cat.name, cat.color);
    }
  }
}

export function getCategoryBadgeStyle(categoryName: string, explicitColor?: string): string {
  const chosenColor = explicitColor || (categoryName ? categoryColorCache.get(categoryName) : undefined);
  if (chosenColor) {
    const matched = CATEGORY_COLORS.find(
      (c) => c.name.toLowerCase() === chosenColor.toLowerCase()
    );
    if (matched) return matched.bg;
  }
  if (!categoryName) {
    return 'bg-[#F0F1EC] text-[#455048] border-[#DCE0D5] dark:bg-[#222B25] dark:text-[#CBD5CE] dark:border-[#344239]';
  }
  let hash = 0;
  for (let i = 0; i < categoryName.length; i++) {
    hash = categoryName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % CATEGORY_COLORS.length;
  return CATEGORY_COLORS[index].bg;
}
