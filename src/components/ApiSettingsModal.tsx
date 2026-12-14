import React, { useEffect, useState } from 'react';
import {
  X,
  Settings,
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Upload,
  Trash2,
  Youtube,
  Send,
  Copy,
  Check,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Language } from '../types';
import {
  AutomationSettings,
  fileToResizedDataUrl,
} from '../services/automationSettings';
import { sendTelegramTextMessage, testTelegramBot } from '../services/telegramService';
import {
  getCachedYouTubeToken,
  requestYouTubeAccessToken,
} from '../services/youtubeUploadService';

interface ApiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  settings: AutomationSettings;
  onSaveSettings: (next: AutomationSettings) => void;
  onYouTubeConnected?: () => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  onClose,
  language,
  settings,
  onSaveSettings,
  onYouTubeConnected,
}) => {
  const isGu = language === 'gu';

  const [telegramBotToken, setTelegramBotToken] = useState(settings.telegramBotToken);
  const [telegramChatId, setTelegramChatId] = useState(settings.telegramChatId);
  const [youtubeOAuthClientId, setYoutubeOAuthClientId] = useState(settings.youtubeOAuthClientId);
  const [mayaPhotoDataUrl, setMayaPhotoDataUrl] = useState(settings.mayaPhotoDataUrl);
  const [showBotToken, setShowBotToken] = useState(false);

  const [savedToast, setSavedToast] = useState(false);
  const [isTestingTg, setIsTestingTg] = useState(false);
  const [tgStatus, setTgStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [isConnectingYt, setIsConnectingYt] = useState(false);
  const [ytStatus, setYtStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedOrigin, setCopiedOrigin] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTelegramBotToken(settings.telegramBotToken);
      setTelegramChatId(settings.telegramChatId);
      setYoutubeOAuthClientId(settings.youtubeOAuthClientId);
      setMayaPhotoDataUrl(settings.mayaPhotoDataUrl);
      setSavedToast(false);
      setTgStatus(null);
      const token = getCachedYouTubeToken();
      if (token) {
        setYtStatus({
          ok: true,
          text: isGu
            ? 'YouTube OAuth સત્ર સક્રિય છે (ઓટો અપલોડ માટે તૈયાર).'
            : 'YouTube OAuth session active (Ready for Auto-Upload).',
        });
      } else {
        setYtStatus(null);
      }
    }
  }, [isOpen, settings, isGu]);

  if (!isOpen) return null;

  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await fileToResizedDataUrl(file, 640);
      setMayaPhotoDataUrl(resized);
    } catch (err: any) {
      setTgStatus({ ok: false, text: err?.message || 'Image upload failed.' });
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...settings,
      telegramBotToken: telegramBotToken.trim(),
      telegramChatId: telegramChatId.trim(),
      youtubeOAuthClientId: youtubeOAuthClientId.trim(),
      mayaPhotoDataUrl,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const handleTestTelegram = async () => {
    setIsTestingTg(true);
    setTgStatus(null);
    try {
      const botCheck = await testTelegramBot(telegramBotToken);
      if (!botCheck.ok) {
        setTgStatus({ ok: false, text: `Telegram Error: ${botCheck.error}` });
        return;
      }
      if (telegramChatId.trim()) {
        const msgRes = await sendTelegramTextMessage(
          telegramBotToken,
          telegramChatId,
          `✅ <b>NewsFlow AI — Telegram કનેક્શન સફળ!</b>\n🤖 Bot: @${botCheck.username || 'bot'}\n📺 Auto-Pilot હવે મંજૂરી માટે સીધો વીડિયો મોકલી શકશે.`
        );
        if (!msgRes.ok) {
          setTgStatus({ ok: false, text: `Bot @${botCheck.username} OK, but Chat ID error: ${msgRes.error}` });
          return;
        }
        setTgStatus({
          ok: true,
          text: isGu
            ? `સફળ! @${botCheck.username} તરફથી Chat ID પર ટેસ્ટ મેસેજ મોકલાઈ ગયો.`
            : `Connected! Test message sent to your Telegram via @${botCheck.username}.`,
        });
      } else {
        setTgStatus({
          ok: true,
          text: isGu
            ? `Bot @${botCheck.username} વેરિફાઈ થયો! હવે Telegram Owner Chat ID દાખલ કરો.`
            : `Bot @${botCheck.username} verified! Enter your Owner Chat ID as well.`,
        });
      }
    } catch (err: any) {
      setTgStatus({ ok: false, text: err?.message || 'Telegram network error.' });
    } finally {
      setIsTestingTg(false);
    }
  };

  const handleConnectYouTube = async () => {
    const cleanId = youtubeOAuthClientId.trim();
    if (!cleanId) {
      setYtStatus({
        ok: false,
        text: isGu ? 'કૃપા કરીને પહેલા YouTube OAuth Client ID દાખલ કરો.' : 'Enter your YouTube OAuth Client ID first.',
      });
      return;
    }
    // Persist Client ID immediately before OAuth popup
    onSaveSettings({
      ...settings,
      telegramBotToken: telegramBotToken.trim(),
      telegramChatId: telegramChatId.trim(),
      youtubeOAuthClientId: cleanId,
      mayaPhotoDataUrl,
    });
    setIsConnectingYt(true);
    setYtStatus(null);
    try {
      await requestYouTubeAccessToken(cleanId, { prompt: 'consent' });
      setYtStatus({
        ok: true,
        text: isGu
          ? '🎉 YouTube ચેનલ કનેક્ટ થઈ ગઈ! હવે Telegram પરથી Approve દબાવતા જ વીડિયો સીધો YouTube Public અપલોડ થશે.'
          : '🎉 YouTube connected! Videos approved via Telegram will now auto-upload to YouTube Public.',
      });
      onYouTubeConnected?.();
    } catch (err: any) {
      setYtStatus({ ok: false, text: err?.message || 'YouTube OAuth connection failed.' });
    } finally {
      setIsConnectingYt(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="bg-slate-950 px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-['Noto_Sans_Gujarati',sans-serif]">
                {isGu ? '⚙️ API Settings અને એન્કર સ્ટુડિયો સેટઅપ' : '⚙️ API Settings & Anchor Studio Setup'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isGu
                  ? 'તમારી વિગતો ફક્ત તમારા બ્રાઉઝરના localStorage માં સુરક્ષિત રીતે સેવ થાય છે.'
                  : 'All settings are saved locally in your browser localStorage for 24/7 automation.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* 1. Telegram Settings */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5" />
                <span>{isGu ? '1. Telegram Approval Bot વિગતો' : '1. Telegram Approval Bot Credentials'}</span>
              </h3>
              <button
                type="button"
                onClick={handleTestTelegram}
                disabled={isTestingTg || !telegramBotToken.trim()}
                className="px-3 py-1 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-200 text-[11px] font-bold flex items-center gap-1.5 transition disabled:opacity-50"
              >
                {isTestingTg ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                <span>{isGu ? 'Telegram ટેસ્ટ કરો' : 'Test Telegram'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Telegram Bot Token (BotFather)
                </label>
                <div className="relative">
                  <input
                    type={showBotToken ? 'text' : 'password'}
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
                    placeholder="123456789:ABCdefGHI..."
                    className="w-full pr-9 pl-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowBotToken((s) => !s)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                  >
                    {showBotToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Telegram Owner Chat ID
                </label>
                <input
                  type="text"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  placeholder="e.g. 987654321"
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {tgStatus && (
              <div
                className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                  tgStatus.ok
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                }`}
              >
                {tgStatus.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{tgStatus.text}</span>
              </div>
            )}
          </div>

          {/* 2. YouTube OAuth Client ID */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                <Youtube className="w-4 h-4" />
                <span>{isGu ? '2. YouTube Auto-Upload (GIS OAuth Client ID)' : '2. YouTube Auto-Upload (GIS OAuth Client ID)'}</span>
              </h3>
              <button
                type="button"
                onClick={handleConnectYouTube}
                disabled={isConnectingYt || !youtubeOAuthClientId.trim()}
                className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1.5 transition disabled:opacity-50"
              >
                {isConnectingYt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Youtube className="w-3.5 h-3.5" />}
                <span>{isGu ? 'YouTube ચેનલ કનેક્ટ કરો' : 'Connect YouTube (GIS)'}</span>
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                YouTube OAuth Client ID (Google Cloud Web Client ID)
              </label>
              <input
                type="text"
                value={youtubeOAuthClientId}
                onChange={(e) => setYoutubeOAuthClientId(e.target.value)}
                placeholder="1234567890-xxxxxxxx.apps.googleusercontent.com"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-red-500"
              />
            </div>

            {originUrl && (
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2 text-[11px]">
                <div className="min-w-0">
                  <span className="text-slate-400 block">
                    {isGu ? 'Google Cloud Authorized JavaScript Origin:' : 'Authorized JavaScript Origin:'}
                  </span>
                  <span className="font-mono text-sky-300 truncate block">{originUrl}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(originUrl);
                    setCopiedOrigin(true);
                    setTimeout(() => setCopiedOrigin(false), 1800);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 shrink-0"
                >
                  {copiedOrigin ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOrigin ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}

            {ytStatus && (
              <div
                className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                  ytStatus.ok
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                }`}
              >
                {ytStatus.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{ytStatus.text}</span>
              </div>
            )}
          </div>

          {/* 3. Anchor Maya Photo Upload */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isGu ? "3. એન્કર 'માયા' નો ફોટો અપલોડ (Video Studio Avatar)" : "3. Anchor 'Maya' Photo Upload (Video Canvas Avatar)"}</span>
            </h3>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-24 h-24 rounded-xl bg-slate-900 border-2 border-rose-500/40 overflow-hidden flex items-center justify-center shrink-0">
                {mayaPhotoDataUrl ? (
                  <img
                    src={mayaPhotoDataUrl}
                    alt="Anchor Maya"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-400 font-bold text-center px-2 font-['Noto_Sans_Gujarati',sans-serif]">
                    એન્કર માયા
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-2 w-full">
                <p className="text-xs text-slate-300 font-['Noto_Sans_Gujarati',sans-serif]">
                  {isGu
                    ? "બ્રાઉઝર વીડિયોમાં ડાબી બાજુ એન્કર 'માયા' નો ફોટો બોલતી વખતે હળવા ઝૂમ/પલ્સ એનિમેશન સાથે દેખાશે."
                    : "Your uploaded portrait of Anchor Maya will appear on the left side of generated broadcast videos with a gentle speaking zoom animation."}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer px-3.5 py-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isGu ? 'ફોટો અપલોડ કરો' : 'Upload Maya Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {mayaPhotoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setMayaPhotoDataUrl('')}
                      className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center gap-1 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      <span>{isGu ? 'દૂર કરો' : 'Remove'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Save Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div>
              {savedToast && (
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isGu ? 'તમામ સેટિંગ્સ localStorage માં સેવ થઈ ગયા!' : 'All settings saved to localStorage!'}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                {isGu ? 'બંધ કરો' : 'Close'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isGu ? 'સેટિંગ્સ સેવ કરો' : 'Save Settings'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
