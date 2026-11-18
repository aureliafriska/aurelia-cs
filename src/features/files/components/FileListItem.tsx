import React from 'react';
import { ExternalLink, Layers, User, ChevronRight } from 'lucide-react';
import { FileItem, getCategoryBadgeStyle } from '../../../types/files';
import { extractCreatorLabel } from './CreatorSuggestionInput';

interface FileListItemProps {
  item: FileItem;
  onClick: () => void;
}

export const FileListItem: React.FC<FileListItemProps> = ({ item, onClick }) => {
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
      className="group px-4 sm:px-5 py-3.5 bg-white dark:bg-[#17221C] hover:bg-[#F9FAF6] dark:hover:bg-[#1C2921] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <h3 className="font-semibold text-sm text-[#142018] dark:text-[#ECF2EE] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] transition-colors truncate">
          {item.title}
        </h3>

        {cat && (
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-md border shrink-0 self-start sm:self-center ${getCategoryBadgeStyle(
              cat
            )}`}
          >
            {cat}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        {item.alightMotionLink && (
          <a
            href={item.alightMotionLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E9F1E5] hover:bg-[#DCE9D6] text-[#19422D] dark:bg-[#1D3E2C] dark:hover:bg-[#244B36] dark:text-[#C7F5DA] text-[11px] font-medium transition-colors"
            title="Open Alight Motion link"
          >
            <Layers className="w-3 h-3" />
            <span className="hidden md:inline">Alight Motion</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-70" />
          </a>
        )}

        {item.creatorLink && (
          <a
            href={item.creatorLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F7F2] hover:bg-[#ECEEE6] dark:bg-[#141E19] dark:hover:bg-[#1E2C24] text-[#142018] dark:text-[#ECF2EE] text-[11px] font-medium border border-[#E4E6DE] dark:border-[#28362D] transition-colors max-w-[140px]"
            title={`Creator: ${creatorLabel}`}
          >
            <User className="w-3 h-3 text-[#5A665E] dark:text-[#98A89E] shrink-0" />
            <span className="truncate">{creatorLabel || 'Creator'}</span>
            <ExternalLink className="w-2.5 h-2.5 opacity-60 shrink-0" />
          </a>
        )}

        <ChevronRight className="w-4 h-4 text-[#8A968E] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] group-hover:translate-x-0.5 transition-all ml-1" />
      </div>
    </div>
  );
};
