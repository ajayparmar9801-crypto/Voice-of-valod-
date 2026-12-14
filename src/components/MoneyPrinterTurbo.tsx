import React, { useEffect, useRef, useState } from 'react';
import {
  Zap,
  Film,
  Download,
  Copy,
  Check,
  Sparkles,
  Loader2,
  AlertCircle,
  Play,
  Volume2,
  TrendingUp,
  Layers,
  RefreshCw,
  CheckCircle2,
  Megaphone,
  Crown,
  Share2
} from 'lucide-react';
import { Language, ZentrixLeadService } from '../types';
import { safeParseJson } from '../services/safeJson';

interface TurboSlide {
  id: number;
  paragraphGu: string;
  captionGu: string;
  visualTheme: string;
  visualLabelGu: string;
  durationSec: number;
}

interface TurboVideoAsset {
  id: string;
  title: string;
  description: string;
  hashtags: string[];
  viralHook: string;
  aspectRatio: '9:16' | '16:9';
  durationSeconds: number;
  geminiPowered: boolean;
  blob: Blob;
  previewUrl: string;
  sizeBytes: number;
  audioUrl: string | null;
  slides: TurboSlide[];
  monetizationPlan: {
    trackLabel: string;
    estimatedRpmInr: number;
    bestUploadTimeIst: string;
    sponsorCallout: string;
    stockKeywords: string[];
  };
  createdAt: string;
}

export interface TurboOwnerApprovalSubmission {
  videoUrl: string;
  aspectRatio: '9:16' | '16:9';
  durationSec: number;
  title: string;
  description: string;
  hashtags: string[];
  viralHook: string;
  targets: {
    youtube: boolean;
    instagram: boolean;
    linkedin: boolean;
  };
}

interface MoneyPrinterTurboProps {
  language: Language;
  onOpenZentrixModal?: (service?: ZentrixLeadService) => void;
  onSendTopicToPipeline?: (topic: {
    titleGujarati: string;
    titleEnglish: string;
    category: string;
    summary: string;
  }) => void;
  onSubmitTurboForOwnerApproval?: (submission: TurboOwnerApprovalSubmission) => void;
}

const GOOGLE_CLIENT_ID_STORAGE_KEY = 'vov_google_oauth_client_id';

const NICHE_PRESETS = [
  {
    id: 'valod-farmers',
    labelGu: 'વ્યારા-બુહારી-સુરત APMC',
    labelEn: 'Vyara-Buhari-Surat APMC',
    topicGu: 'વ્યારા, બુહારી અને સુરત APMC માર્કેટમાં ડાંગર, તલ અને ભીંડાના તાજા લાઈવ ભાવ અને ટ્રેન્ડ',
    topicEn: "Vyara, Buhari and Surat APMC live mandi rates and 7-day trends for paddy, sesame and lady's finger",
    track: 'youtube_shorts_cpm' as const
  },
  {
    id: 'zentrix-48h',
    labelGu: 'Zentrix Digital 48h બિઝનેસ',
    labelEn: 'Zentrix Digital 48h Offer',
    topicGu: 'વાલોડ અને તાપીના વેપારીઓ માટે ૪૮ કલાકમાં વેબસાઇટ અને ડિજિટલ માર્કેટિંગ',
    topicEn: 'Launch your local business website and digital ad campaign in 48 hours with Zentrix Digital',
    track: 'zentrix_client_promo' as const
  },
  {
    id: 'gujarat-jobs',
    labelGu: 'ગુજરાત રોજગાર & સ્કિલ અપડેટ',
    labelEn: 'Gujarat Jobs & Tech Skills',
    topicGu: 'સુરત-તાપી અને GIFT City માં યુવાનો માટે નવી IT, ફિનટેક અને સરકારી નોકરીઓ',
    topicEn: 'New IT, FinTech and government job opportunities in Surat, Tapi and GIFT City',
    track: 'youtube_shorts_cpm' as const
  },
  {
    id: 'local-sponsor',
    labelGu: 'લોકલ દુકાન / ઇન્સ્ટિટ્યૂટ જાહેરાત',
    labelEn: 'Local Shop Ad Spot',
    topicGu: 'વાલોડ બજારમાં દુકાનો, કોચિંગ ક્લાસ અને શોરૂમ માટે ખાસ વિડિયો જાહેરાત સ્પોટ',
    topicEn: 'High-converting local video advertisement spot for shops and institutes in Valod',
    track: 'local_sponsor_spot' as const
  }
];

export const MoneyPrinterTurbo: React.FC<MoneyPrinterTurboProps> = ({
  language,
  onOpenZentrixModal,
  onSendTopicToPipeline,
  onSubmitTurboForOwnerApproval
}) => {
  const isGu = language === 'gu';
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  const [topicInput, setTopicInput] = useState(
    isGu
      ? 'વાલોડ અને વ્યારા APMC માર્કેટમાં ડાંગર-શેરડીના તાજા ભાવ અને ખેડૂત સબસિડી'
      : 'Valod & Vyara APMC latest paddy and sugarcane rates plus farmer subsidy updates'
  );
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9'>('9:16');
  const [durationSeconds, setDurationSeconds] = useState<30 | 60>(30);
  const [languageMode, setLanguageMode] = useState<'gujarati' | 'bilingual' | 'english'>('gujarati');
  const [monetizationTrack, setMonetizationTrack] = useState<
    'youtube_shorts_cpm' | 'zentrix_client_promo' | 'local_sponsor_spot'
  >('youtube_shorts_cpm');

  const [isGenerating, setIsGenerating] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [stageMessage, setStageMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [queue, setQueue] = useState<TurboVideoAsset[]>([]);
  const [activeAssetId, setActiveAssetId] = useState<string | null>(null);
  const [editableSlides, setEditableSlides] = useState<TurboSlide[]>([]);
  const [copiedMeta, setCopiedMeta] = useState(false);

  // Target Channels for 12-Agent Owner Approval Publishing
  const [publishTargets, setPublishTargets] = useState<{
    youtube: boolean;
    instagram: boolean;
    linkedin: boolean;
  }>({
    youtube: true,
    instagram: true,
    linkedin: true
  });
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  // Revenue & Sponsor Estimator Controls
  const [dailyViews, setDailyViews] = useState<number>(8500);
  const [monthlyVideos, setMonthlyVideos] = useState<number>(30);
  const [monthlySponsors, setMonthlySponsors] = useState<number>(4);
  const [sponsorRateInr, setSponsorRateInr] = useState<number>(2500);

  const activeAsset = queue.find((item) => item.id === activeAssetId) || queue[0] || null;

  useEffect(() => {
    try {
      localStorage.removeItem(GOOGLE_CLIENT_ID_STORAGE_KEY);
    } catch {}
    const img = new Image();
    img.src = '/assets/voice-of-valod-zentrix-logo.svg';
    img.onload = () => {
      logoImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    if (activeAsset) {
      setEditableSlides(activeAsset.slides.map((s) => ({ ...s })));
    } else {
      setEditableSlides([]);
    }
    setSubmittedNotice(null);
  }, [activeAssetId, queue.length]);

  const drawTurboSlideFrame = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    slide: TurboSlide,
    idx: number,
    total: number,
    ratio: '9:16' | '16:9',
    titleBanner: string,
    sponsorTag: string
  ) => {
    const isPortrait = ratio === '9:16';

    // Crisp deep navy + crimson/gold broadcast gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (slide.visualTheme === 'agriculture') {
      grad.addColorStop(0, '#042f2e');
      grad.addColorStop(0.5, '#071528');
      grad.addColorStop(1, '#14532d');
    } else if (slide.visualTheme === 'weather') {
      grad.addColorStop(0, '#082f49');
      grad.addColorStop(0.5, '#071528');
      grad.addColorStop(1, '#1e3a8a');
    } else if (slide.visualTheme === 'community') {
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(0.5, '#071528');
      grad.addColorStop(1, '#881337');
    } else {
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.55, '#0b1e3b');
      grad.addColorStop(1, '#7f1d1d');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric studio grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Top broadcast header bar
    const topH = isPortrait ? 86 : 64;
    ctx.fillStyle = 'rgba(185, 28, 28, 0.96)';
    ctx.fillRect(0, 0, w, topH);

    if (logoImgRef.current && logoImgRef.current.complete && logoImgRef.current.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(40, topH / 2, 22, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImgRef.current, 18, topH / 2 - 22, 44, 44);
      ctx.restore();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${isPortrait ? '20px' : '22px'} "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('VOICE OF VALOD • TURBO STUDIO', 74, topH / 2 + 7);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 14px "Plus Jakarta Sans", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`SCENE ${idx + 1}/${total}`, w - 22, topH / 2 + 5);

    // Main high-contrast focal card
    const padX = isPortrait ? 38 : 64;
    const cardY = isPortrait ? 150 : 108;
    const cardW = w - padX * 2;
    const cardH = isPortrait ? h - 410 : h - 265;

    ctx.fillStyle = 'rgba(7, 21, 40, 0.86)';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(padX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    // Kicker banner inside card
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(padX + 24, cardY + 24, Math.min(cardW - 48, 440), 34);
    ctx.fillStyle = '#071528';
    ctx.font = `bold ${isPortrait ? '16px' : '15px'} "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(slide.captionGu || '⚡ VOICE OF VALOD TURBO', padX + 36, cardY + 47);

    // Wrapped main narrative copy
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold ${isPortrait ? '30px' : '28px'} "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif`;
    const words = String(slide.paragraphGu || '').split(/\s+/);
    let currentLine = '';
    let textY = cardY + (isPortrait ? 128 : 112);
    const maxW = cardW - 56;
    const lineStep = isPortrait ? 44 : 40;
    let linesRendered = 0;

    for (let i = 0; i < words.length; i++) {
      const candidate = currentLine + words[i] + ' ';
      if (ctx.measureText(candidate).width > maxW && i > 0) {
        ctx.fillText(currentLine.trim(), padX + 28, textY);
        currentLine = words[i] + ' ';
        textY += lineStep;
        linesRendered += 1;
        if (linesRendered >= (isPortrait ? 9 : 5)) break;
      } else {
        currentLine = candidate;
      }
    }
    if (linesRendered < (isPortrait ? 9 : 5) && currentLine.trim()) {
      ctx.fillText(currentLine.trim(), padX + 28, textY);
    }

    // Visual tag at bottom of focal card
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(slide.visualLabelGu || titleBanner.slice(0, 48), padX + 28, cardY + cardH - 26);

    // Bottom CTA & Ticker Strip
    const footerH = isPortrait ? 132 : 84;
    const footerY = h - footerH;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.96)';
    ctx.fillRect(0, footerY, w, footerH);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, footerY, w, 4);

    ctx.fillStyle = '#fbbf24';
    ctx.font = `bold ${isPortrait ? '18px' : '16px'} "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(sponsorTag || 'Subscribe @voiceofvalod • Powered by Zentrix Digital', padX, footerY + (isPortrait ? 48 : 34));

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `${isPortrait ? '15px' : '14px'} "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(titleBanner.slice(0, isPortrait ? 42 : 76), padX, footerY + (isPortrait ? 86 : 62));
  };

  const compileSlidesToMp4Blob = async (
    slides: TurboSlide[],
    ratio: '9:16' | '16:9',
    durSec: number,
    audioB64: string | null,
    audioMime: string | null,
    titleBanner: string,
    sponsorTag: string
  ): Promise<Blob> => {
    const width = ratio === '9:16' ? 720 : 1280;
    const height = ratio === '9:16' ? 1280 : 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable for rendering frames.');

    const framesBase64 = slides.map((slide, idx) => {
      drawTurboSlideFrame(ctx, width, height, slide, idx, slides.length, ratio, titleBanner, sponsorTag);
      return canvas.toDataURL('image/png');
    });

    const muxRes = await fetch('/api/studio/ai-video/mux-mp4', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        framesBase64,
        audioBase64: audioB64,
        audioMimeType: audioMime || 'audio/wav',
        durationSeconds: durSec,
        width,
        height
      })
    });
    const muxParsed = await safeParseJson(muxRes);
    const muxData = muxParsed.data;
    if (!muxRes.ok || !muxData?.success || !muxData.downloadUrl) {
      throw new Error(muxData?.messageGu || muxData?.error || 'FFmpeg MP4 compilation failed');
    }

    const blobRes = await fetch(muxData.downloadUrl);
    return await blobRes.blob();
  };

  const runSingleTurboBuild = async (
    targetTopic: string,
    track: 'youtube_shorts_cpm' | 'zentrix_client_promo' | 'local_sponsor_spot',
    runMode: 'gemini_turbo' | 'template_quick'
  ): Promise<TurboVideoAsset> => {
    setStageMessage(
      runMode === 'gemini_turbo'
        ? isGu
          ? 'Google Gemini વડે વાયરલ સ્ક્રિપ્ટ અને Anchor Maya ઓડિયો બને છે...'
          : 'Generating viral script & Anchor Maya voiceover via Google Gemini...'
        : isGu
        ? 'ક્વિક ટેમ્પ્લેટ સ્લાઇડ્સ તૈયાર થાય છે...'
        : 'Preparing quick template scenes...'
    );

    const res = await fetch('/api/studio/money-printer-turbo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topicOrKeyword: targetTopic,
        monetizationTrack: track,
        aspectRatio,
        durationSeconds,
        languageMode,
        mode: runMode,
        generateAudio: runMode === 'gemini_turbo'
      })
    });
    const parsed = await safeParseJson(res);
    const data = parsed.data;
    if (!res.ok || !data?.success) {
      throw new Error(data?.messageGu || data?.error || 'Turbo generation failed');
    }

    const slides: TurboSlide[] = Array.isArray(data.slides) ? data.slides : [];
    const sponsorTag = data.monetizationPlan?.sponsorCallout || 'Subscribe @voiceofvalod • Zentrix Digital';

    setStageMessage(
      isGu
        ? `FFmpeg ${durationSeconds}s ${aspectRatio} MP4 વિડિયો કમ્પાઇલ થાય છે...`
        : `Compiling ${durationSeconds}s ${aspectRatio} MP4 via FFmpeg...`
    );

    const mp4Blob = await compileSlidesToMp4Blob(
      slides,
      aspectRatio,
      durationSeconds,
      data.audioWavBase64 || null,
      data.audioMimeType || null,
      data.youtubeTitle || targetTopic,
      sponsorTag
    );

    const audioUrl = data.audioWavBase64
      ? `data:${data.audioMimeType || 'audio/wav'};base64,${data.audioWavBase64}`
      : null;

    fetch('/api/traffic/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'video_export' })
    }).catch(() => {});

    return {
      id: `turbo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: data.youtubeTitle || targetTopic,
      description: data.youtubeDescriptionGu || '',
      hashtags: Array.isArray(data.hashtags) ? data.hashtags : ['#VoiceOfValod', '#Valod', '#Tapi'],
      viralHook: data.viralHook || slides[0]?.paragraphGu || '',
      aspectRatio,
      durationSeconds,
      geminiPowered: Boolean(data.geminiPowered),
      blob: mp4Blob,
      previewUrl: URL.createObjectURL(mp4Blob),
      sizeBytes: mp4Blob.size,
      audioUrl,
      slides,
      monetizationPlan: data.monetizationPlan,
      createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    };
  };

  const handleGenerateTurbo = async (runMode: 'gemini_turbo' | 'template_quick') => {
    if (!topicInput.trim()) return;
    setIsGenerating(true);
    setErrorMsg(null);
    setBatchProgress(null);
    try {
      const asset = await runSingleTurboBuild(topicInput.trim(), monetizationTrack, runMode);
      setQueue((prev) => [asset, ...prev]);
      setActiveAssetId(asset.id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Generation failed');
    } finally {
      setIsGenerating(false);
      setStageMessage('');
    }
  };

  const handleBatchGenerateThree = async (runMode: 'gemini_turbo' | 'template_quick') => {
    const batchTargets = NICHE_PRESETS.slice(0, 3);
    setIsGenerating(true);
    setErrorMsg(null);
    setBatchProgress({ current: 1, total: batchTargets.length });

    try {
      for (let i = 0; i < batchTargets.length; i++) {
        setBatchProgress({ current: i + 1, total: batchTargets.length });
        const item = batchTargets[i];
        const topicStr = isGu ? item.topicGu : item.topicEn;
        const asset = await runSingleTurboBuild(topicStr, item.track, runMode);
        setQueue((prev) => [asset, ...prev]);
        setActiveAssetId(asset.id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Batch build interrupted');
    } finally {
      setIsGenerating(false);
      setBatchProgress(null);
      setStageMessage('');
    }
  };

  const handleRecompileEditedSlides = async () => {
    if (!activeAsset || editableSlides.length === 0) return;
    setIsGenerating(true);
    setErrorMsg(null);
    setStageMessage(isGu ? 'સુધારેલી સ્લાઇડ્સ પરથી MP4 ફરી બને છે...' : 'Recompiling MP4 with edited slides...');
    try {
      const mp4Blob = await compileSlidesToMp4Blob(
        editableSlides,
        activeAsset.aspectRatio,
        activeAsset.durationSeconds,
        null,
        null,
        activeAsset.title,
        activeAsset.monetizationPlan.sponsorCallout
      );
      const nextUrl = URL.createObjectURL(mp4Blob);
      setQueue((prev) =>
        prev.map((q) =>
          q.id === activeAsset.id
            ? {
                ...q,
                slides: editableSlides.map((s) => ({ ...s })),
                blob: mp4Blob,
                previewUrl: nextUrl,
                sizeBytes: mp4Blob.size
              }
            : q
        )
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Recompile error');
    } finally {
      setIsGenerating(false);
      setStageMessage('');
    }
  };

  const handleDownloadAsset = (asset: TurboVideoAsset) => {
    const a = document.createElement('a');
    a.href = asset.previewUrl;
    a.download = `VoiceOfValod_Turbo_${asset.aspectRatio.replace(':', 'x')}_${asset.durationSeconds}s.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendTo12AgentOwnerApproval = (asset: TurboVideoAsset) => {
    if (!onSubmitTurboForOwnerApproval) return;
    onSubmitTurboForOwnerApproval({
      videoUrl: asset.previewUrl,
      aspectRatio: asset.aspectRatio,
      durationSec: asset.durationSeconds,
      title: asset.title,
      description: asset.description,
      hashtags: asset.hashtags,
      viralHook: asset.viralHook,
      targets: publishTargets
    });
    setSubmittedNotice(
      isGu
        ? '👑 વિડિયો ૧૨-એજન્ટ પાઈપલાઈન (Agents 5 & 12) દ્વારા ઓનર અપ્રૂવલ કતારમાં મોકલાયો!'
        : '👑 Video routed through 12 AI Agents (Agents 5 & 12) to Owner Approval Queue!'
    );
  };

  // Monthly Revenue Projection Calculation (transparent formula)
  const rpmInr = activeAsset?.monetizationPlan?.estimatedRpmInr || (monetizationTrack === 'youtube_shorts_cpm' ? 145 : 420);
  const monthlyViews = dailyViews * 30;
  const estAdSenseInr = Math.round((monthlyViews / 1000) * Math.min(rpmInr, 185));
  const estSponsorInr = monthlySponsors * sponsorRateInr;
  const estTotalMonthlyInr = estAdSenseInr + estSponsorInr;

  return (
    <div className="space-y-6">
      {/* Primary Control Deck (Single Dominant Focal Anchor) */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
              <Zap className="w-4 h-4 shrink-0" />
              <span>{isGu ? 'વોઇસ ઓફ વાલોડ × ઝેન્ટ્રિક્સ ડિજિટલ' : 'Voice of Valod × Zentrix Digital'}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-400">{isGu ? 'ઓટોમેટેડ વિડિયો ફેક્ટરી' : 'Automated Video Factory'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight font-['Noto_Sans_Gujarati',sans-serif]">
              {isGu ? 'Money Printer Turbo — ઝડપી વિડિયો અને આવક સ્ટુડિયો' : 'Money Printer Turbo — High-Velocity Video & Revenue Studio'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed font-['Noto_Sans_Gujarati',sans-serif]">
              {isGu
                ? 'એક ક્લિકમાં YouTube Shorts (9:16) અથવા Full HD (16:9) MP4 વિડિયો, Anchor Maya વોઇસઓવર અને સ્પોન્સર-રેડી SEO બનાવો — સીધા @voiceofvalod પર અપલોડ કરવા તૈયાર.'
                : 'Generate YouTube Shorts (9:16) or Full HD (16:9) MP4 bulletins, Anchor Maya voiceover, and sponsor-ready SEO metadata ready for @voiceofvalod.'}
            </p>
          </div>

          <div className="flex items-center gap-6 text-xs text-slate-300 shrink-0 font-mono tabular-nums">
            <div>
              <span className="block text-slate-400 font-sans">{isGu ? 'તૈયાર વિડિયો' : 'Queue Ready'}</span>
              <span className="text-lg font-bold text-white">{queue.length} MP4</span>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div>
              <span className="block text-slate-400 font-sans">{isGu ? 'અંદાજિત માસિક' : 'Est. Monthly'}</span>
              <span className="text-lg font-bold text-amber-400">₹{estTotalMonthlyInr.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Niche Presets (Interactive Buttons) */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-400 block">
            {isGu ? 'હાઇ-CTR ટોપિક પસંદ કરો અથવા નીચે લખો:' : 'Select a high-CTR niche or enter your own topic:'}
          </span>
          <div className="flex flex-wrap gap-2">
            {NICHE_PRESETS.map((preset) => {
              const targetTopic = isGu ? preset.topicGu : preset.topicEn;
              const isSelected = topicInput === targetTopic;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setTopicInput(targetTopic);
                    setMonetizationTrack(preset.track);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    isSelected
                      ? 'bg-red-600 text-white border-red-500 shadow'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {isGu ? preset.labelGu : preset.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Topic Input & Segmented Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">
              {isGu ? 'વિડિયો વિષય / કીવર્ડ (Topic or Keyword)' : 'Video Topic / Target Keyword'}
            </label>
            <textarea
              rows={2}
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder={isGu ? 'ઉદા. વાલોડમાં નવી યોજના અથવા બિઝનેસ ઓફર...' : 'e.g. Valod mandi rates or local business spotlight...'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white font-['Noto_Sans_Gujarati',sans-serif] focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-400 block">
                {isGu ? 'વિડિયો ફોર્મેટ & સમય' : 'Format & Duration'}
              </span>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setAspectRatio('9:16')}
                  className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-bold transition ${
                    aspectRatio === '9:16' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  9:16 Shorts
                </button>
                <button
                  type="button"
                  onClick={() => setAspectRatio('16:9')}
                  className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-bold transition ${
                    aspectRatio === '16:9' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  16:9 HD
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setDurationSeconds(30)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    durationSeconds === 30 ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  30s Fast
                </button>
                <button
                  type="button"
                  onClick={() => setDurationSeconds(60)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    durationSeconds === 60 ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  60s Full
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-slate-400 block">
                {isGu ? 'ભાષા & મોનેટાઇઝેશન' : 'Language & Track'}
              </span>
              <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                {(
                  [
                    { id: 'gujarati', label: 'ગુજરાતી' },
                    { id: 'bilingual', label: 'Mix' },
                    { id: 'english', label: 'EN' }
                  ] as const
                ).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLanguageMode(l.id)}
                    className={`min-h-[36px] px-2 py-1 rounded-md text-xs font-semibold transition ${
                      languageMode === l.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <select
                value={monetizationTrack}
                onChange={(e) => setMonetizationTrack(e.target.value as any)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-red-500"
              >
                <option value="youtube_shorts_cpm">{isGu ? 'YouTube AdSense & Shorts' : 'YouTube AdSense & Shorts'}</option>
                <option value="zentrix_client_promo">{isGu ? 'Zentrix Digital ક્લાયન્ટ ઓફર' : 'Zentrix Digital Agency Promo'}</option>
                <option value="local_sponsor_spot">{isGu ? 'લોકલ બિઝનેસ સ્પોન્સર સ્લોટ' : 'Local Business Sponsor Slot'}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Action Row: Single Dominant Primary CTA + Secondary Utilities */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => handleGenerateTurbo('gemini_turbo')}
            disabled={isGenerating || !topicInput.trim()}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-sm font-bold shadow-lg flex items-center gap-2 transition disabled:opacity-50"
          >
            {isGenerating && !batchProgress ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {isGu ? '⚡ Gemini AI થી MP4 વિડિયો બનાવો' : '⚡ Generate MP4 with Gemini AI'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleGenerateTurbo('template_quick')}
            disabled={isGenerating || !topicInput.trim()}
            className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold flex items-center gap-2 transition disabled:opacity-50"
          >
            <Film className="w-4 h-4 text-amber-400" />
            <span>{isGu ? 'ક્વિક ટેમ્પ્લેટ MP4 (કી વગર)' : 'Quick Template MP4 (No API Key)'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleBatchGenerateThree('template_quick')}
            disabled={isGenerating}
            className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-2 transition disabled:opacity-50"
            title={isGu ? '૩ ટ્રેન્ડિંગ વિષયો માટે એકસાથે ૩ MP4 બનાવો' : 'Build 3 trending MP4 videos sequentially'}
          >
            <Layers className="w-4 h-4 text-sky-400" />
            <span>
              {batchProgress
                ? isGu
                  ? `બેચ ${batchProgress.current}/${batchProgress.total}...`
                  : `Batch ${batchProgress.current}/${batchProgress.total}...`
                : isGu
                ? '૩-વિડિયો બેચ કતાર બનાવો'
                : 'Build 3-Video Batch'}
            </span>
          </button>
        </div>

        {stageMessage && (
          <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-sky-300 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{stageMessage}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p>{errorMsg}</p>
              <button
                type="button"
                onClick={() => handleGenerateTurbo('template_quick')}
                className="text-amber-300 hover:underline font-bold"
              >
                {isGu ? '→ અત્યારે "Quick Template MP4" થી વિડિયો બનાવો' : '→ Build now using Quick Template MP4'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Main 2-Column Workspace: Active Video Preview + Revenue Estimator & Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 Cols: Video Output, Scene Customizer & YouTube Upload */}
        <div className="lg:col-span-7 space-y-5">
          {activeAsset ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                    <span>{activeAsset.aspectRatio}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeAsset.durationSeconds}s</span>
                    <span aria-hidden="true">·</span>
                    <span>{(activeAsset.sizeBytes / (1024 * 1024)).toFixed(2)} MB</span>
                    <span aria-hidden="true">·</span>
                    <span className={activeAsset.geminiPowered ? 'text-sky-400' : 'text-amber-400'}>
                      {activeAsset.geminiPowered ? 'Gemini AI + Voice' : 'Template MP4'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mt-1 truncate font-['Noto_Sans_Gujarati',sans-serif]">
                    {activeAsset.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => handleDownloadAsset(activeAsset)}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>{isGu ? 'MP4 ડાઉનલોડ' : 'Download MP4'}</span>
                </button>
              </div>

              {/* Rendered MP4 Player */}
              <div className="bg-black rounded-xl p-3 flex justify-center border border-slate-800">
                <video
                  key={activeAsset.previewUrl}
                  src={activeAsset.previewUrl}
                  controls
                  playsInline
                  className={`rounded-lg bg-black ${
                    activeAsset.aspectRatio === '9:16' ? 'max-h-[460px] max-w-[270px] w-full' : 'max-h-[380px] w-full'
                  }`}
                />
              </div>

              {activeAsset.audioUrl && (
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4" />
                    <span>{isGu ? 'Anchor Maya AI વોઇસઓવર:' : 'Anchor Maya Voiceover:'}</span>
                  </span>
                  <audio controls src={activeAsset.audioUrl} className="h-8 w-full sm:w-72" />
                </div>
              )}

              {/* 12 AI Agents -> Owner Approval -> YouTube / Instagram / LinkedIn Handoff */}
              <div className="bg-slate-950 border border-amber-500/40 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-xs font-bold text-white">
                      {isGu
                        ? '૧૨ AI એજન્ટ્સ → ઓનર અપ્રૂવલ → ડાયરેક્ટ પબ્લિશ'
                        : '12 AI Agents → Owner Approval → Multi-Platform Publish'}
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-400 font-semibold">
                    {isGu ? 'OAuth કી બંધ • ૧-ક્લિક સ્ટુડિયો પબ્લિશ' : 'Keys Disabled • 1-Click Safe Publish'}
                  </span>
                </div>

                {/* Target Platform Toggles */}
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {(
                    [
                      { id: 'youtube', label: 'YouTube (@voiceofvalod)', activeCls: 'border-red-500/60 bg-red-950/50 text-red-200' },
                      { id: 'instagram', label: 'Instagram Reels', activeCls: 'border-pink-500/60 bg-pink-950/50 text-pink-200' },
                      { id: 'linkedin', label: 'LinkedIn Page', activeCls: 'border-sky-500/60 bg-sky-950/50 text-sky-200' }
                    ] as const
                  ).map((plat) => {
                    const checked = publishTargets[plat.id];
                    return (
                      <button
                        key={plat.id}
                        type="button"
                        onClick={() =>
                          setPublishTargets((prev) => ({ ...prev, [plat.id]: !prev[plat.id] }))
                        }
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border font-semibold flex items-center justify-center gap-1.5 transition ${
                          checked ? plat.activeCls : 'border-slate-800 bg-slate-900 text-slate-500'
                        }`}
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${checked ? 'opacity-100' : 'opacity-30'}`} />
                        <span className="truncate">{plat.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSendTo12AgentOwnerApproval(activeAsset)}
                    disabled={!onSubmitTurboForOwnerApproval || (!publishTargets.youtube && !publishTargets.instagram && !publishTargets.linkedin)}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 via-red-600 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-white text-xs font-bold shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>
                      {isGu
                        ? '👑 12 AI Agents → Owner Approval (YouTube · Instagram · LinkedIn)'
                        : '👑 Send Video to 12 Agents → Owner Approval (YouTube · Instagram · LinkedIn)'}
                    </span>
                  </button>

                  {onSendTopicToPipeline && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendTopicToPipeline({
                          titleGujarati: activeAsset.title,
                          titleEnglish: activeAsset.title,
                          category: 'Valod & Tapi',
                          summary: activeAsset.viralHook
                        })
                      }
                      className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition"
                    >
                      {isGu ? '૧૨-એજન્ટ પાઈપલાઈનમાં ચલાવો' : 'Run Topic in 12 Agents'}
                    </button>
                  )}
                </div>

                {submittedNotice && (
                  <p className="text-xs text-emerald-300 font-semibold">{submittedNotice}</p>
                )}
              </div>

              {/* Editable Scenes + Recompile */}
              <div className="space-y-2.5 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-300">
                    {isGu ? 'સ્લાઇડ્સ એડિટ કરો અને MP4 અપડેટ કરો:' : 'Edit Scene Copy & Re-compile MP4:'}
                  </span>
                  <button
                    type="button"
                    onClick={handleRecompileEditedSlides}
                    disabled={isGenerating}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                    <span>{isGu ? 'MP4 ફરી બનાવો' : 'Re-compile MP4'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {editableSlides.map((slide, idx) => (
                    <div key={slide.id} className="bg-slate-950 border border-slate-800 rounded-lg p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                        <span>Scene {idx + 1}</span>
                        <span>{slide.durationSec}s</span>
                      </div>
                      <input
                        type="text"
                        value={slide.captionGu}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditableSlides((prev) =>
                            prev.map((s, sIdx) => (sIdx === idx ? { ...s, captionGu: val } : s))
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-amber-300 font-semibold focus:outline-none focus:border-red-500"
                      />
                      <textarea
                        rows={2}
                        value={slide.paragraphGu}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditableSlides((prev) =>
                            prev.map((s, sIdx) => (sIdx === idx ? { ...s, paragraphGu: val } : s))
                          );
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-slate-200 font-['Noto_Sans_Gujarati',sans-serif] focus:outline-none focus:border-red-500"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-800 mx-auto flex items-center justify-center text-red-400">
                <Play className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white font-['Noto_Sans_Gujarati',sans-serif]">
                {isGu ? 'પ્રથમ ટર્બો MP4 વિડિયો બનાવવા તૈયાર' : 'Ready to Build Your First Turbo MP4'}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                {isGu
                  ? 'ઉપરથી ટોપિક પસંદ કરો અને "⚡ Gemini AI થી MP4 વિડિયો બનાવો" અથવા "ક્વિક ટેમ્પ્લેટ MP4" પર ક્લિક કરો.'
                  : 'Pick a high-CTR niche above and click Generate MP4 with Gemini AI or Quick Template MP4.'}
              </p>
            </div>
          )}
        </div>

        {/* Right 5 Cols: Revenue Calculator, SEO Kit & Batch Queue */}
        <div className="lg:col-span-5 space-y-5">
          {/* Revenue & Sponsor Calculator */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>{isGu ? 'આવક & સ્પોન્સર કેલ્ક્યુલેટર' : 'Revenue & Sponsor Estimator'}</span>
              </h3>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {monthlyVideos} {isGu ? 'વિડિયો/મહિનો' : 'videos/mo'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-slate-950 p-3 rounded-lg border border-slate-800 font-mono tabular-nums">
              <div>
                <span className="block text-[11px] font-sans text-slate-400">AdSense</span>
                <span className="text-sm font-bold text-emerald-400">₹{estAdSenseInr.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="block text-[11px] font-sans text-slate-400">{isGu ? 'સ્પોન્સર્સ' : 'Sponsors'}</span>
                <span className="text-sm font-bold text-sky-400">₹{estSponsorInr.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="block text-[11px] font-sans text-slate-400">{isGu ? 'કુલ અંદાજ' : 'Total Est.'}</span>
                <span className="text-sm font-bold text-amber-400">₹{estTotalMonthlyInr.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1 font-mono tabular-nums">
                  <span className="font-sans">{isGu ? 'દૈનિક વ્યૂઝ (Daily Views):' : 'Daily Views:'}</span>
                  <span>{dailyViews.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min={1000}
                  max={50000}
                  step={500}
                  value={dailyViews}
                  onChange={(e) => setDailyViews(Number(e.target.value))}
                  className="w-full accent-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">
                    {isGu ? 'માસિક અપલોડ્સ:' : 'Videos / Month:'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={monthlyVideos}
                    onChange={(e) => setMonthlyVideos(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-white font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    {isGu ? 'સ્પોન્સર ડીલ્સ / મહિનો:' : 'Local Sponsors / Mo:'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={monthlySponsors}
                    onChange={(e) => setMonthlySponsors(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 text-white font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-slate-300 mb-1 font-mono tabular-nums">
                  <span className="font-sans">{isGu ? 'લોકલ જાહેરાત રેટ (₹ / સ્પોન્સર):' : 'Sponsor Rate (₹ / spot):'}</span>
                  <span>₹{sponsorRateInr.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={10000}
                  step={250}
                  value={sponsorRateInr}
                  onChange={(e) => setSponsorRateInr(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            </div>

            {onOpenZentrixModal && (
              <button
                type="button"
                onClick={() => onOpenZentrixModal('News Advertisement')}
                className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                <Megaphone className="w-4 h-4" />
                <span>{isGu ? 'નવો લોકલ સ્પોન્સર / લીડ ઉમેરો (Zentrix)' : 'Add Local Sponsor / Lead (Zentrix)'}</span>
              </button>
            )}
          </div>

          {/* SEO & Upload Kit for Active Video */}
          {activeAsset && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  {isGu ? 'YouTube SEO & સ્ક્રિપ્ટ કિટ' : 'YouTube SEO Kit'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `${activeAsset.title}\n\n${activeAsset.description}\n\n${activeAsset.hashtags.join(' ')}`
                    );
                    setCopiedMeta(true);
                    setTimeout(() => setCopiedMeta(false), 2000);
                  }}
                  className="text-xs font-bold text-amber-300 flex items-center gap-1"
                >
                  {copiedMeta ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMeta ? (isGu ? 'કોપી થયું' : 'Copied') : (isGu ? 'બધું કોપી' : 'Copy Kit')}</span>
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line font-['Noto_Sans_Gujarati',sans-serif]">
                {activeAsset.description}
              </p>
              <div className="text-xs text-slate-400 font-mono">
                {activeAsset.hashtags.join(' · ')}
              </div>
              <div className="text-xs text-slate-400 pt-1 border-t border-slate-800">
                <span>{isGu ? 'શ્રેષ્ઠ અપલોડ સમય:' : 'Best Upload Time:'} </span>
                <span className="text-slate-200 font-semibold">{activeAsset.monetizationPlan.bestUploadTimeIst}</span>
              </div>
            </div>
          )}

          {/* Session Render Queue */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-lg space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center justify-between">
              <span>{isGu ? 'ટર્બો પ્રોડક્શન કતાર (Queue)' : 'Turbo Render Queue'}</span>
              <span className="text-xs font-mono tabular-nums text-slate-400">{queue.length}</span>
            </h3>
            {queue.length === 0 ? (
              <p className="text-xs text-slate-500">
                {isGu ? 'હજુ સુધી કોઈ વિડિયો બન્યો નથી.' : 'No turbo videos compiled yet in this session.'}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {queue.map((item) => {
                  const isCurrent = item.id === activeAsset?.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setActiveAssetId(item.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition flex items-center justify-between gap-2 ${
                        isCurrent
                          ? 'bg-red-950/35 border-red-500/60 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate font-['Noto_Sans_Gujarati',sans-serif]">{item.title}</p>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                          {item.aspectRatio} · {item.durationSeconds}s · {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB · {item.createdAt}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadAsset(item);
                        }}
                        className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 shrink-0"
                        title="Download MP4"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
