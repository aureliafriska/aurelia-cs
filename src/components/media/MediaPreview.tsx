import React, { useState, useEffect, useMemo } from 'react';
import {
  isValidWebUrl,
  parseTikTokUrl,
  parseYouTubeUrl,
  fetchTikTokOEmbed,
  MediaSourceInfo,
  TikTokOEmbedResponse,
} from '../../lib/media';
import { PlatformBadge } from '../ui/Badges';
import { ExternalLink, Play, VideoOff, Film, X } from 'lucide-react';

interface MediaPreviewProps {
  tiktokLink?: string | null;
  youtubeLink?: string | null;
  size?: 'detail' | 'compact' | 'form';
  className?: string;
}

export const MediaPreview: React.FC<MediaPreviewProps> = ({
  tiktokLink,
  youtubeLink,
  size = 'detail',
  className = '',
}) => {
  const tiktokSource = useMemo<MediaSourceInfo | null>(() => {
    if (!isValidWebUrl(tiktokLink)) return null;
    return (
      parseTikTokUrl(tiktokLink) || {
        platform: 'tiktok',
        originalUrl: tiktokLink!.trim(),
        aspectRatio: '9:16',
      }
    );
  }, [tiktokLink]);

  const youtubeSource = useMemo<MediaSourceInfo | null>(() => {
    if (!isValidWebUrl(youtubeLink)) return null;
    return (
      parseYouTubeUrl(youtubeLink) || {
        platform: 'youtube',
        originalUrl: youtubeLink!.trim(),
        aspectRatio: '16:9',
      }
    );
  }, [youtubeLink]);

  const [tiktokThumbUrl, setTiktokThumbUrl] = useState<string | null>(null);
  const [tiktokData, setTiktokData] = useState<TikTokOEmbedResponse | null>(null);
  const [tiktokStatus, setTiktokStatus] = useState<'idle' | 'loading' | 'success' | 'failed'>('idle');
  const [hasImageError, setHasImageError] = useState<boolean>(false);
  const [isPlayingEmbed, setIsPlayingEmbed] = useState<boolean>(false);

  const tiktokUrl = tiktokSource?.originalUrl || null;

  useEffect(() => {
    let cancelled = false;

    if (!tiktokUrl) {
      setTiktokThumbUrl(null);
      setTiktokData(null);
      setTiktokStatus('idle');
      return;
    }

    setTiktokStatus('loading');
    setTiktokThumbUrl(null);
    setTiktokData(null);

    fetchTikTokOEmbed(tiktokUrl)
      .then((data) => {
        if (cancelled) return;
        if (data && data.thumbnail_url) {
          setTiktokThumbUrl(data.thumbnail_url);
          setTiktokData(data);
          setTiktokStatus('success');
        } else {
          setTiktokThumbUrl(null);
          setTiktokData(null);
          setTiktokStatus('failed');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setTiktokThumbUrl(null);
        setTiktokData(null);
        setTiktokStatus('failed');
      });

    return () => {
      cancelled = true;
    };
  }, [tiktokUrl]);

  // If TikTok is present and fails/is restricted, automatically replace with YouTube when available
  const mediaSource: MediaSourceInfo | null = useMemo(() => {
    if (tiktokSource) {
      if (tiktokStatus === 'failed' && youtubeSource) {
        return youtubeSource;
      }
      return tiktokSource;
    }
    return youtubeSource;
  }, [tiktokSource, tiktokStatus, youtubeSource]);

  const activePlatform = mediaSource?.platform || null;
  const activeUrl = mediaSource?.originalUrl || null;

  useEffect(() => {
    setHasImageError(false);
    setIsPlayingEmbed(false);
  }, [activePlatform, activeUrl]);

  const isLoading = mediaSource?.platform === 'tiktok' && tiktokStatus === 'loading';
  const thumbnailUrl =
    mediaSource?.platform === 'youtube'
      ? mediaSource.thumbnailUrl || null
      : mediaSource?.platform === 'tiktok'
      ? tiktokThumbUrl
      : null;

  const handleImageLoadError = () => {
    if (mediaSource?.platform === 'tiktok') {
      setTiktokThumbUrl(null);
      setTiktokStatus('failed');
    } else {
      setHasImageError(true);
    }
  };

  if (!mediaSource) {
    if (size === 'compact') return null;

    return (
      <div
        className={`bg-[#F6F7F2] dark:bg-[#141E19] border border-dashed border-[#D6DBD0] dark:border-[#2C3B32] rounded-lg p-4 flex items-center justify-center text-center gap-2.5 text-[#5A665E] dark:text-[#98A89E] ${className}`}
      >
        <Film className="w-4 h-4 opacity-60 shrink-0" />
        <span className="text-xs">
          No media preview available. Add a TikTok or YouTube link to see a preview.
        </span>
      </div>
    );
  }

  const handleOpenOriginal = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(mediaSource.originalUrl, '_blank', 'noopener,noreferrer');
  };

  if (size === 'compact') {
    return (
      <div
        className={`relative w-12 h-12 rounded-lg overflow-hidden bg-[#F1F3EC] dark:bg-[#1E2C24] border border-[#E4E6DE] dark:border-[#28362D] shrink-0 flex items-center justify-center group ${className}`}
        title={`Preview: ${mediaSource.platform === 'tiktok' ? 'TikTok' : 'YouTube'}`}
      >
        {thumbnailUrl && !hasImageError ? (
          <img
            src={thumbnailUrl}
            alt={`${mediaSource.platform} preview`}
            loading="lazy"
            onError={handleImageLoadError}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center p-1 text-center">
            {mediaSource.platform === 'tiktok' ? (
              <span className="text-[9px] font-bold text-[#C81E45] dark:text-[#FDA4AF]">TikTok</span>
            ) : (
              <span className="text-[9px] font-bold text-[#B91C1C] dark:text-[#FCA5A5]">YouTube</span>
            )}
            <Film className="w-3 h-3 text-[#5A665E] dark:text-[#98A89E] mt-0.5" />
          </div>
        )}

        <div className="absolute top-1 right-1">
          <span
            className={`w-2 h-2 rounded-full block shadow-xs ${
              mediaSource.platform === 'tiktok' ? 'bg-[#FE2C55]' : 'bg-[#FF0000]'
            }`}
          />
        </div>
      </div>
    );
  }

  if (size === 'form') {
    return (
      <div
        className={`bg-[#F6F7F2] dark:bg-[#141E19] rounded-lg p-3 border border-[#E4E6DE] dark:border-[#28362D] flex items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-lg bg-[#EAECE4] dark:bg-[#1E2C24] overflow-hidden shrink-0 flex items-center justify-center border border-[#DCE0D5] dark:border-[#2B3B31]">
            {thumbnailUrl && !hasImageError ? (
              <img
                src={thumbnailUrl}
                alt="Preview"
                className="w-full h-full object-cover"
                onError={handleImageLoadError}
              />
            ) : (
              <Film className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E]" />
            )}
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <PlatformBadge platform={mediaSource.platform} />
              <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] truncate">
                {mediaSource.isShort ? 'Vertical (9:16)' : 'Horizontal (16:9)'}
              </span>
            </div>
            <span className="text-xs text-[#142018] dark:text-[#ECF2EE] font-medium truncate mt-0.5">
              {mediaSource.platform === 'tiktok' && tiktokData?.title
                ? tiktokData.title
                : mediaSource.originalUrl}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenOriginal}
          className="text-xs font-medium text-[#19422D] dark:text-[#6EE7A8] hover:underline flex items-center gap-1 shrink-0 p-1 cursor-pointer"
        >
          <span>Open link</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const isVertical = mediaSource.aspectRatio === '9:16';

  return (
    <div
      className={`bg-[#F6F7F2] dark:bg-[#141E19] rounded-xl p-4 sm:p-5 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-3 ${className}`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <PlatformBadge platform={mediaSource.platform} />
          <span className="text-xs text-[#5A665E] dark:text-[#98A89E] font-medium">
            {mediaSource.platform === 'tiktok'
              ? 'TikTok Video Preview'
              : mediaSource.isShort
              ? 'YouTube Shorts (9:16)'
              : 'YouTube Video (16:9)'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenOriginal}
          className="inline-flex items-center gap-1 text-xs text-[#19422D] dark:text-[#6EE7A8] hover:underline font-medium cursor-pointer"
        >
          <span>Open on {mediaSource.platform === 'tiktok' ? 'TikTok' : 'YouTube'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex justify-center w-full">
        <div
          className={`relative rounded-lg overflow-hidden bg-[#EAECE4] dark:bg-[#0F1713] border border-[#DCE0D5] dark:border-[#2B3B31] flex items-center justify-center ${
            isVertical
              ? 'w-full max-w-[240px] aspect-[9/16]'
              : 'w-full max-w-[480px] aspect-[16/9]'
          }`}
        >
          {isPlayingEmbed && mediaSource.embedUrl ? (
            <div className="relative w-full h-full bg-black">
              <iframe
                src={`${mediaSource.embedUrl}&autoplay=1`}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
              <button
                type="button"
                onClick={() => setIsPlayingEmbed(false)}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition-colors z-10 cursor-pointer"
                title="Close player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center p-6 text-center gap-2">
              <div className="w-6 h-6 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">Loading preview...</span>
            </div>
          ) : thumbnailUrl && !hasImageError ? (
            <div
              onClick={handleOpenOriginal}
              className="relative w-full h-full cursor-pointer group flex items-center justify-center bg-black/20"
            >
              <img
                src={thumbnailUrl}
                alt="Video thumbnail"
                onError={handleImageLoadError}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
              />

              <div className="absolute inset-0 bg-black/30 group-hover:bg-black/45 transition-colors flex items-center justify-center gap-2">
                {mediaSource.platform === 'youtube' && mediaSource.embedUrl ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsPlayingEmbed(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#19422D] text-white font-medium text-xs shadow-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play video</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/95 dark:bg-[#17221C]/95 text-[#142018] dark:text-[#ECF2EE] text-xs font-medium shadow-md">
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open on TikTok</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-6 text-center gap-2.5 max-w-[220px]">
              <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#17221C] border border-[#E4E6DE] dark:border-[#28362D] flex items-center justify-center text-[#5A665E] dark:text-[#98A89E]">
                <VideoOff className="w-5 h-5 opacity-70" />
              </div>
              <span className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                {mediaSource.platform === 'tiktok'
                  ? 'TikTok Preview Fallback'
                  : 'Thumbnail Unavailable'}
              </span>
              <p className="text-[11px] text-[#5A665E] dark:text-[#98A89E] leading-tight">
                {mediaSource.platform === 'tiktok'
                  ? 'TikTok metadata is restricted. Click below to view the video directly.'
                  : 'Unable to load YouTube thumbnail.'}
              </p>
              <button
                type="button"
                onClick={handleOpenOriginal}
                className="mt-1 px-3 py-1.5 rounded-lg bg-[#19422D] text-white dark:bg-[#2B6E4B] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer flex items-center gap-1.5"
              >
                <span>Open Video</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {mediaSource.platform === 'tiktok' && tiktokData?.title && (
        <p className="text-xs text-[#5A665E] dark:text-[#98A89E] text-center px-4 italic line-clamp-2">
          "{tiktokData.title}"
        </p>
      )}
    </div>
  );
};
