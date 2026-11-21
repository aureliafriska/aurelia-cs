export type MediaPlatform = 'tiktok' | 'youtube';

export interface MediaSourceInfo {
  platform: MediaPlatform;
  originalUrl: string;
  videoId?: string;
  isShort?: boolean;
  aspectRatio: '9:16' | '16:9';
  thumbnailUrl?: string;
  embedUrl?: string;
}

export interface TikTokOEmbedResponse {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
  thumbnail_width?: number;
  thumbnail_height?: number;
  html?: string;
}

/**
 * Validates whether a string is a well-formed HTTP/HTTPS URL
 */
export function isValidWebUrl(urlStr?: string | null): boolean {
  if (!urlStr || typeof urlStr !== 'string') return false;
  const trimmed = urlStr.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extracts YouTube video information if valid
 */
export function parseYouTubeUrl(urlStr?: string | null): MediaSourceInfo | null {
  if (!isValidWebUrl(urlStr)) return null;

  try {
    const parsed = new URL(urlStr!.trim());
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

    let videoId: string | undefined;
    let isShort = false;

    if (hostname === 'youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || undefined;
      } else if (parsed.pathname.startsWith('/shorts/')) {
        const parts = parsed.pathname.split('/');
        videoId = parts[2] || undefined;
        isShort = true;
      } else if (parsed.pathname.startsWith('/embed/')) {
        const parts = parsed.pathname.split('/');
        videoId = parts[2] || undefined;
      } else if (parsed.pathname.startsWith('/live/')) {
        const parts = parsed.pathname.split('/');
        videoId = parts[2] || undefined;
      }
    } else if (hostname === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0]?.split('?')[0] || undefined;
    }

    // Clean videoId (YouTube IDs are 11 characters)
    if (videoId && /^[\w-]{11}$/.test(videoId)) {
      return {
        platform: 'youtube',
        originalUrl: urlStr!.trim(),
        videoId,
        isShort,
        aspectRatio: isShort ? '9:16' : '16:9',
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
      };
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Extracts TikTok video information if valid
 */
export function parseTikTokUrl(urlStr?: string | null): MediaSourceInfo | null {
  if (!isValidWebUrl(urlStr)) return null;

  try {
    const parsed = new URL(urlStr!.trim());
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');

    const isTikTokHost =
      hostname === 'tiktok.com' ||
      hostname === 'vm.tiktok.com' ||
      hostname === 'vt.tiktok.com' ||
      hostname.endsWith('.tiktok.com');

    if (!isTikTokHost) return null;

    let videoId: string | undefined;
    // Format: /@user/video/1234567890
    const videoMatch = parsed.pathname.match(/\/video\/(\d+)/);
    if (videoMatch && videoMatch[1]) {
      videoId = videoMatch[1];
    }

    return {
      platform: 'tiktok',
      originalUrl: urlStr!.trim(),
      videoId,
      isShort: true,
      aspectRatio: '9:16',
    };
  } catch {
    return null;
  }
}

/**
 * Media Preview Selection Logic (Priority with YouTube Fallback):
 * 1. If tiktokLink is valid and non-empty -> TikTok is attempted first
 * 2. If tiktokLink is empty OR TikTok metadata/thumbnail fails and youtubeLink is valid -> YouTube is selected
 * 3. Otherwise -> null (Neutral placeholder)
 */
export function getPrimaryMediaSource(
  tiktokLink?: string | null,
  youtubeLink?: string | null
): MediaSourceInfo | null {
  const hasTikTok = isValidWebUrl(tiktokLink);
  const hasYouTube = isValidWebUrl(youtubeLink);

  if (hasTikTok) {
    const parsedTikTok = parseTikTokUrl(tiktokLink);
    if (parsedTikTok) return parsedTikTok;
    // In case TikTok host wasn't parsed standardly but is a valid URL provided in TikTok Link
    return {
      platform: 'tiktok',
      originalUrl: tiktokLink!.trim(),
      aspectRatio: '9:16',
    };
  }

  if (hasYouTube) {
    const parsedYouTube = parseYouTubeUrl(youtubeLink);
    if (parsedYouTube) return parsedYouTube;
    return {
      platform: 'youtube',
      originalUrl: youtubeLink!.trim(),
      aspectRatio: '16:9',
    };
  }

  return null;
}

// Memory cache for TikTok oEmbed responses to minimize network requests
const oEmbedCache = new Map<string, TikTokOEmbedResponse | null>();

/**
 * Fetches official TikTok oEmbed metadata with in-memory caching and error tolerance.
 */
export async function fetchTikTokOEmbed(url: string): Promise<TikTokOEmbedResponse | null> {
  const cleanUrl = url.trim();
  if (oEmbedCache.has(cleanUrl)) {
    return oEmbedCache.get(cleanUrl) || null;
  }

  try {
    const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanUrl)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(oembedUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      oEmbedCache.set(cleanUrl, null);
      return null;
    }

    const data: TikTokOEmbedResponse = await response.json();
    oEmbedCache.set(cleanUrl, data);
    return data;
  } catch (error) {
    // Graceful fallback on CORS, network restrictions, timeout, or private/deleted video
    oEmbedCache.set(cleanUrl, null);
    return null;
  }
}
