export interface AutomationSettings {
  telegramBotToken: string;
  telegramChatId: string;
  youtubeOAuthClientId: string;
  mayaPhotoDataUrl: string;
  telegramLastUpdateId: number;
}

const STORAGE_KEY = 'newsflow_automation_settings_v1';

const DEFAULT_SETTINGS: AutomationSettings = {
  telegramBotToken: '',
  telegramChatId: '',
  youtubeOAuthClientId: '',
  mayaPhotoDataUrl: '',
  telegramLastUpdateId: 0,
};

export function loadAutomationSettings(): AutomationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      telegramBotToken: typeof parsed.telegramBotToken === 'string' ? parsed.telegramBotToken.trim() : '',
      telegramChatId: typeof parsed.telegramChatId === 'string' ? parsed.telegramChatId.trim() : '',
      youtubeOAuthClientId: typeof parsed.youtubeOAuthClientId === 'string' ? parsed.youtubeOAuthClientId.trim() : '',
      mayaPhotoDataUrl: typeof parsed.mayaPhotoDataUrl === 'string' ? parsed.mayaPhotoDataUrl : '',
      telegramLastUpdateId: typeof parsed.telegramLastUpdateId === 'number' ? parsed.telegramLastUpdateId : 0,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveAutomationSettings(settings: AutomationSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not persist automation settings in localStorage:', err);
  }
}

export function updateTelegramOffset(lastUpdateId: number): void {
  const current = loadAutomationSettings();
  if (lastUpdateId > current.telegramLastUpdateId) {
    saveAutomationSettings({
      ...current,
      telegramLastUpdateId: lastUpdateId,
    });
  }
}

export async function fileToResizedDataUrl(file: File, maxSize = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
