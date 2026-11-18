import React from 'react';
import { ContentStatus } from '../../types/content';
import { FileEdit, Clock, CheckCircle2 } from 'lucide-react';

export const StatusBadge: React.FC<{ status: ContentStatus; size?: 'sm' | 'md' }> = ({
  status,
  size = 'md',
}) => {
  const configs = {
    draft: {
      label: 'Draft',
      className: 'badge-draft',
      dotColor: 'bg-[#D97706] dark:bg-[#FBBF24]',
      icon: <FileEdit className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />,
    },
    scheduled: {
      label: 'Scheduled',
      className: 'badge-scheduled',
      dotColor: 'bg-[#2563EB] dark:bg-[#60A5FA]',
      icon: <Clock className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />,
    },
    live: {
      label: 'Live',
      className: 'badge-live',
      dotColor: 'bg-[#16A34A] dark:bg-[#4ADE80]',
      icon: <CheckCircle2 className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />,
    },
  };

  const current = configs[status] || configs.draft;
  const padding = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${padding} ${current.className} select-none whitespace-nowrap`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dotColor}`} aria-hidden="true" />
      <span>{current.label}</span>
    </span>
  );
};

export const PlatformBadge: React.FC<{ platform: 'tiktok' | 'youtube' | 'discord'; active?: boolean }> = ({
  platform,
  active = true,
}) => {
  const configs = {
    tiktok: {
      label: 'TikTok',
      color: active
        ? 'bg-[#FFF0F3] text-[#C81E45] border-[#FAD1DB] dark:bg-[#3B1722] dark:text-[#FDA4AF] dark:border-[#632537]'
        : 'opacity-40 bg-[#F3F5EF] border-[#E4E6DE] text-[#5A665E]',
    },
    youtube: {
      label: 'YouTube',
      color: active
        ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] dark:bg-[#3D1616] dark:text-[#FCA5A5] dark:border-[#632323]'
        : 'opacity-40 bg-[#F3F5EF] border-[#E4E6DE] text-[#5A665E]',
    },
    discord: {
      label: 'Discord',
      color: active
        ? 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE] dark:bg-[#1E2246] dark:text-[#A5B4FC] dark:border-[#333A73]'
        : 'opacity-40 bg-[#F3F5EF] border-[#E4E6DE] text-[#5A665E]',
    },
  };

  const item = configs[platform];

  return (
    <span
      className={`inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-md border whitespace-nowrap ${item.color}`}
    >
      {item.label}
    </span>
  );
};

export const ChecklistProgress: React.FC<{
  completed: number;
  total: number;
  size?: 'sm' | 'md';
}> = ({ completed, total, size = 'md' }) => {
  const isAllDone = total > 0 && completed === total;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1.5 rounded-full bg-[#E6E9E0] dark:bg-[#27372E] overflow-hidden">
        <div
          className={`h-full transition-all duration-300 rounded-full ${
            isAllDone ? 'bg-[#16A34A] dark:bg-[#4ADE80]' : 'bg-[#19422D] dark:bg-[#6EE7A8]'
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <span
        className={`tabular-nums font-medium ${
          isAllDone
            ? 'text-[#16A34A] dark:text-[#4ADE80]'
            : 'text-[#5A665E] dark:text-[#98A89E]'
        } ${size === 'sm' ? 'text-[11px]' : 'text-xs'}`}
      >
        {completed}/{total}
      </span>
    </div>
  );
};
