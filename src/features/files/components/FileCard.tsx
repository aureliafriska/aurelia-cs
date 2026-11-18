import React from 'react';
import { ExternalLink, Layers, User, ArrowRight } from 'lucide-react';
import { FileItem, getCategoryBadgeStyle } from '../../../types/files';
import { extractCreatorLabel } from './CreatorSuggestionInput';

interface FileCardProps {
  item: FileItem;
  onClick: () => void;
}

export const FileCard: React.FC<FileCardProps> = ({ item, onClick }) => {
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
      className="group bg-white dark:bg-[#17221C] rounded-xl p-5 border border-[#E4E6DE] dark:border-[#28362D] hover:border-[#19422D]/60 dark:hover:border-[#6EE7A8]/50 hover:shadow-sm transition-all duration-150 cursor-pointer flex flex-col justify-between gap-4 select-none shadow-xs"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-base text-[#142018] dark:text-[#ECF2EE] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] transition-colors line-clamp-2 leading-snug">
            {item.title}
          </h3>
          <ArrowRight className="w-4 h-4 text-[#8A968E] group-hover:text-[#19422D] dark:group-hover:text-[#6EE7A8] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
        </div>

        {cat ? (
          <div className="flex items-center">
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${getCategoryBadgeStyle(cat)}`}
            >
              {cat}
            </span>
          </div>
        ) : (
          <div className="text-[11px] text-[#8A968E] dark:text-[#6B7C71]">No category</div>
        )}

        {item.notes && (
          <p className="text-xs text-[#5A665E] dark:text-[#98A89E] line-clamp-2 leading-relaxed">
            {item.notes}
          </p>
        )}
      </div>

      {/* Links Bar */}
      <div className="pt-3 border-t border-[#ECEEE7] dark:border-[#26362C] flex flex-wrap items-center gap-2">
        {item.alightMotionLink && (
          <a
            href={item.alightMotionLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#E9F1E5] hover:bg-[#DCE9D6] text-[#19422D] dark:bg-[#1D3E2C] dark:hover:bg-[#244B36] dark:text-[#C7F5DA] text-xs font-medium transition-colors"
            title="Open Alight Motion project"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Alight Motion</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </a>
        )}

        {item.creatorLink && (
          <a
            href={item.creatorLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F6F7F2] hover:bg-[#ECEEE6] dark:bg-[#141E19] dark:hover:bg-[#1E2C24] text-[#142018] dark:text-[#ECF2EE] text-xs font-medium border border-[#E4E6DE] dark:border-[#28362D] transition-colors max-w-[200px]"
            title={`Creator: ${creatorLabel}`}
          >
            <User className="w-3.5 h-3.5 text-[#5A665E] dark:text-[#98A89E] shrink-0" />
            <span className="truncate">{creatorLabel || 'Creator'}</span>
            <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
          </a>
        )}

        {!item.alightMotionLink && !item.creatorLink && (
          <span className="text-[11px] text-[#8A968E] dark:text-[#6B7C71]">No external links</span>
        )}
      </div>
    </div>
  );
};
