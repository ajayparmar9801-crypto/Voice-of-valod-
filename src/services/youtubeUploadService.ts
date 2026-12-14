const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const YOUTUBE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube.upload';
const YOUTUBE_MULTIPART_UPLOAD_URL =
  'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status';

// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedYouTubeAccessToken: string | null = null;
let cachedYouTubeTokenExpiresAt = 0;

export function getCachedYouTubeToken(): string | null {
  if (cachedYouTubeAccessToken && Date.now() < cachedYouTubeTokenExpiresAt - 30_000) {
    return cachedYouTubeAccessToken;
  }
  return null;
}

export function clearCachedYouTubeToken(): void {
  cachedYouTubeAccessToken = null;
  cachedYouTubeTokenExpiresAt = 0;
}

export async function loadGisLibrary(): Promise<void> {
  if (typeof window === 'undefined') throw new Error('Browser environment required.');
  if (window.google?.accounts?.oauth2) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_URL}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (window.google?.accounts?.oauth2) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services.'));
    document.head.appendChild(script);
  });
}

export async function requestYouTubeAccessToken(
  clientId: string,
  options: { prompt?: '' | 'consent' | 'select_account' } = {}
): Promise<{ accessToken: string; expiresIn: number }> {
  const cleanClientId = clientId.trim();
  if (!cleanClientId) {
    throw new Error('YouTube OAuth Client ID is not configured in ⚙️ API Settings.');
  }

  await loadGisLibrary();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services OAuth2 client is unavailable.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const tokenClient = oauth2.initTokenClient({
      client_id: cleanClientId,
      scope: YOUTUBE_UPLOAD_SCOPE,
      callback: (resp) => {
        if (settled) return;
        settled = true;
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google OAuth authorization failed.'));
          return;
        }
        const expiresIn = Number(resp.expires_in) || 3600;
        cachedYouTubeAccessToken = resp.access_token;
        cachedYouTubeTokenExpiresAt = Date.now() + expiresIn * 1000;
        resolve({ accessToken: resp.access_token, expiresIn });
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        reject(new Error(err?.message || err?.type || 'Google OAuth popup cancelled or blocked.'));
      },
    });

    tokenClient.requestAccessToken(
      options.prompt !== undefined ? { prompt: options.prompt } : {}
    );
  });
}

export async function ensureYouTubeAccessToken(clientId: string): Promise<string> {
  const cached = getCachedYouTubeToken();
  if (cached) return cached;
  const res = await requestYouTubeAccessToken(clientId, { prompt: '' });
  return res.accessToken;
}

export async function uploadVideoToYouTube(params: {
  accessToken: string;
  videoBlob: Blob;
  title: string;
  description: string;
  tags?: string[];
  privacyStatus?: 'public' | 'unlisted' | 'private';
  onProgress?: (percent: number) => void;
}): Promise<{
  videoId: string;
  watchUrl: string;
  studioUrl: string;
}> {
  const metadata = {
    snippet: {
      title: params.title.slice(0, 98),
      description: params.description.slice(0, 4900),
      tags: params.tags || ['VoiceOfValod', 'TapiNews', 'Vyara', 'Valod', 'GujaratNews'],
      categoryId: '25', // News & Politics
      defaultLanguage: 'gu',
    },
    status: {
      privacyStatus: params.privacyStatus || 'public',
      selfDeclaredMadeForKids: false,
    },
  };

  const boundary = `vov_yt_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`;
  const mediaHeader = `--${boundary}\r\nContent-Type: ${params.videoBlob.type || 'video/webm'}\r\n\r\n`;
  const endBoundary = `\r\n--${boundary}--`;

  const multipartBody = new Blob([metaPart, mediaHeader, params.videoBlob, endBoundary], {
    type: `multipart/related; boundary=${boundary}`,
  });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', YOUTUBE_MULTIPART_UPLOAD_URL, true);
    xhr.setRequestHeader('Authorization', `Bearer ${params.accessToken}`);
    xhr.setRequestHeader('Content-Type', `multipart/related; boundary=${boundary}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && params.onProgress) {
        params.onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && json?.id) {
          params.onProgress?.(100);
          resolve({
            videoId: json.id,
            watchUrl: `https://www.youtube.com/watch?v=${json.id}`,
            studioUrl: `https://studio.youtube.com/video/${json.id}/edit`,
          });
        } else {
          if (xhr.status === 401) {
            clearCachedYouTubeToken();
          }
          const msg = json?.error?.message || `YouTube upload failed (HTTP ${xhr.status})`;
          reject(new Error(msg));
        }
      } catch {
        reject(new Error(`YouTube upload error (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading video to YouTube Data API v3.'));
    xhr.send(multipartBody);
  });
}
