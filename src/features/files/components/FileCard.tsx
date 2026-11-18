import React from 'react';
import { Folder, Layers, User } from 'lucide-react';
import { FileItem, getCategoryBadgeStyle } from '../../../types/files';
import { extractCreatorLabel } from './CreatorSuggestionInput';

interface FileCardProps {
  item: FileItem;
  categoryColor?: string;
  onClick: () => void;
}

export const FileCard: React.FC<FileCardProps> = ({ item, categoryColor, onClick }) => {
  const creatorLabel = item.creatorLink ? extractCreatorLabel(item.creatorLink) : null;
  const cat = item.category || (item.categories && item.categories[0]);

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="group aspect-square bg-white dark:bg-[#17221C] rounded-xl p-3.5 sm:p-4 border border-[#E4E6DE] dark:border-[#28362D] hover:border-[#19422D]/60 dark:hover:border-[#6EE7A8]/50 hover:bg-[#FAFBF8] dark:hover:bg-[#1B2922] hover:shadow-sm transition-all duration-150 cursor-pointer flex flex-col justify-between gap-2 select-none shadow-xs overflow-hidden"
    >
      {/* Top Row: Drive-style Folder Icon + Quick External Link Buttons */}
      <div className="flex items-start justify-between gap-2 shrink-0">
        <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
          <Folder className="w-5 h-5 sm:w-5.5 sm:h-5.5" fill="currentColor" fillOpacity={0.22} />
        </div>

        {(item.alightMotionLink || item.creatorLink) && (
          <div className="flex items-center gap-1 shrink-0">
            {item.alightMotionLink && (
              <a
                href={item.alightMotionLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="w-7 h-7 rounded-lg bg-[#E9F1E5] hover:bg-[#DCE9D6] text-[#19422D] dark:bg-[#1D3E2C] dark:hover:bg-[#244B36] dark:text-[#C7F5DA] flex items-center justify-center transition-colors"
                title="Open Alight Motion project"
                aria-label="Open Alight Motion project"
              >
                <Layers className="w-3.5 h-3.5" />
              </a>
            )}
            {item.creatorLink && (
              <a
                href={item.creatorLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="w-7 h-7 rounded-lg bg-[#F6F7F2] hover:bg-[#ECEEE6] dark:bg-[#141E19] dark:hover:bg-[#1E2C24] text-[#5A665E] hover:text-[#142018] dark:text-[#98A89E] dark:hover:text-[#ECF2EE] border border-[#E4E6DE] dark:border-[#28362D] flex items-center justify-center transition-colors"
                title={`Creator: ${creatorLabel || 'Link'}`}
                aria-label={`Open creator: ${creatorLabel || 'Link'}`}
              >
                <User className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Middle: Folder Title & Optional Notes */}
      <div className="flex-1 flex flex-col justify-center min-h-0">
        <h3 className="font-semibold text-sm sm:text-[15px] text-[#142018] dark:text-[#ECF2EE] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] transition-colors line-clamp-2 leading-snug break-words">
          {item.title}
        </h3>

        {item.notes && (
          <p className="hidden sm:line-clamp-2 text-[11px] text-[#5A665E] dark:text-[#98A89E] mt-1 leading-relaxed">
            {item.notes}
          </p>
        )}
      </div>

      {/* Bottom: Category Tag or Creator Handle */}
      <div className="pt-2 border-t border-[#ECEEE7] dark:border-[#26362C] flex items-center justify-between gap-1.5 min-w-0 shrink-0">
        {cat ? (
          <span
            className={`text-[10px] sm:text-[11px] font-medium px-2 py-0.5 rounded-md border truncate max-w-full ${getCategoryBadgeStyle(
              cat,
              categoryColor
            )}`}
          >
            {cat}
          </span>
        ) : (
          <span className="text-[10px] sm:text-[11px] text-[#8A968E] dark:text-[#6B7C71] truncate">
            No category
          </span>
        )}
      </div>
    </div>
  );
};
