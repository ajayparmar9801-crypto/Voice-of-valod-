import { safeParseJson } from './safeJson';

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export interface TelegramUpdateItem {
  update_id: number;
  callback_query?: {
    id: string;
    from: {
      id: number;
      first_name?: string;
      username?: string;
    };
    message?: {
      message_id: number;
      chat: { id: number };
      caption?: string;
      text?: string;
    };
    data?: string;
  };
  message?: {
    message_id: number;
    chat: { id: number };
    text?: string;
  };
}

export async function testTelegramBot(botToken: string): Promise<{
  ok: boolean;
  username?: string;
  firstName?: string;
  error?: string;
}> {
  const token = botToken.trim();
  if (!token) return { ok: false, error: 'Telegram Bot Token is empty.' };

  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getMe`);
  const parsed = await safeParseJson<any>(res);
  if (!parsed.data?.ok) {
    return {
      ok: false,
      error: parsed.data?.description || (parsed.isHtml ? 'Telegram returned non-JSON response.' : `HTTP ${res.status}`),
    };
  }
  return {
    ok: true,
    username: parsed.data.result?.username,
    firstName: parsed.data.result?.first_name,
  };
}

export async function sendTelegramTextMessage(
  botToken: string,
  chatId: string,
  text: string
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  const token = botToken.trim();
  const chat = chatId.trim();
  if (!token || !chat) {
    return { ok: false, error: 'Telegram Bot Token and Chat ID are required.' };
  }

  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chat,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: false,
    }),
  });

  const parsed = await safeParseJson<any>(res);
  if (!parsed.data?.ok) {
    return {
      ok: false,
      error: parsed.data?.description || (parsed.isHtml ? 'Telegram returned non-JSON response.' : `HTTP ${res.status}`),
    };
  }
  return { ok: true, messageId: parsed.data.result?.message_id };
}

export async function sendTelegramApprovalVideo(params: {
  botToken: string;
  chatId: string;
  videoBlob: Blob;
  fileExtension: string;
  headlineGu: string;
  location: string;
  factScore: number;
  scriptPreviewGu?: string;
}): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  const token = params.botToken.trim();
  const chat = params.chatId.trim();
  if (!token || !chat) {
    return { ok: false, error: 'Telegram Bot Token and Owner Chat ID are required in API Settings.' };
  }

  const escapeHtml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const shortScript = (params.scriptPreviewGu || '').slice(0, 320);
  const rawCaption = [
    `🔴 <b>વોઇસ ઓફ વાલોડ — ઓનર અપ્રૂવલ માટે ન્યૂઝ વીડિયો તૈયાર</b>`,
    ``,
    `📰 <b>${escapeHtml(params.headlineGu)}</b>`,
    `📍 ${escapeHtml(params.location)} | 🛡️ ફેક્ટ-ચેક: <b>${params.factScore}%</b>`,
    shortScript ? `\n🎙️ <i>${escapeHtml(shortScript)}${(params.scriptPreviewGu || '').length > 320 ? '...' : ''}</i>` : '',
    ``,
    `👇 YouTube પર સીધો પબ્લિશ કરવા નીચેનું બટન દબાવો:`,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 1000);

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '✅ Approve & YouTube પર મૂકો', callback_data: 'approve_news' },
        { text: '❌ Reject કરો', callback_data: 'reject_news' },
      ],
    ],
  };

  const formData = new FormData();
  formData.append('chat_id', chat);
  formData.append(
    'video',
    params.videoBlob,
    `voice_of_valod_${Date.now()}.${params.fileExtension || 'webm'}`
  );
  formData.append('caption', rawCaption);
  formData.append('parse_mode', 'HTML');
  formData.append('supports_streaming', 'true');
  formData.append('reply_markup', JSON.stringify(replyMarkup));

  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendVideo`, {
    method: 'POST',
    body: formData,
  });

  const parsed = await safeParseJson<any>(res);
  if (!parsed.data?.ok) {
    return {
      ok: false,
      error:
        parsed.data?.description ||
        (parsed.isHtml ? 'Telegram returned non-JSON response.' : `Telegram sendVideo failed (HTTP ${res.status})`),
    };
  }

  return {
    ok: true,
    messageId: parsed.data.result?.message_id,
  };
}

export async function getTelegramUpdates(
  botToken: string,
  offset: number
): Promise<{ ok: boolean; updates: TelegramUpdateItem[]; error?: string }> {
  const token = botToken.trim();
  if (!token) return { ok: false, updates: [], error: 'Missing token' };

  const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates?offset=${offset}&timeout=0&allowed_updates=${encodeURIComponent(JSON.stringify(['callback_query', 'message']))}`;
  const res = await fetch(url);
  const parsed = await safeParseJson<any>(res);
  if (!parsed.data?.ok) {
    return {
      ok: false,
      updates: [],
      error: parsed.data?.description || (parsed.isHtml ? 'Non-JSON response' : `HTTP ${res.status}`),
    };
  }
  return {
    ok: true,
    updates: Array.isArray(parsed.data.result) ? parsed.data.result : [],
  };
}

export async function answerTelegramCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text: string
): Promise<void> {
  const token = botToken.trim();
  if (!token || !callbackQueryId) return;
  try {
    await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text: text.slice(0, 190),
        show_alert: false,
      }),
    });
  } catch {
    // Non-fatal
  }
}
