export interface BroadcastVideoOptions {
  headlineGu: string;
  scriptGu: string;
  location?: string;
  mayaPhotoUrl?: string;
  tickerText?: string;
  factScore?: number;
  aspectRatio?: '16:9' | '9:16';
  maxDurationSec?: number;
  onProgress?: (percent: number, stageGu: string) => void;
}

export interface GeneratedBroadcastVideo {
  blob: Blob;
  objectUrl: string;
  mimeType: string;
  fileExtension: 'webm' | 'mp4';
  durationSec: number;
  headlineGu: string;
  scriptGu: string;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = (text || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function pickSupportedRecorderMime(): { mimeType: string; ext: 'webm' | 'mp4' } {
  const candidates: { mime: string; ext: 'webm' | 'mp4' }[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, ext: c.ext };
    }
  }
  return { mimeType: 'video/webm', ext: 'webm' };
}

function pickGujaratiVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('gu')) ||
    voices.find((v) => v.lang.toLowerCase().includes('in')) ||
    voices[0] ||
    null
  );
}

export async function generateNewsBroadcastVideo(
  options: BroadcastVideoOptions
): Promise<GeneratedBroadcastVideo> {
  const {
    headlineGu,
    scriptGu,
    location = 'તાપી · વ્યારા · વાલોડ · ગુજરાત',
    mayaPhotoUrl = '',
    tickerText,
    factScore = 96,
    aspectRatio = '16:9',
    maxDurationSec = 26,
    onProgress,
  } = options;

  onProgress?.(5, 'એન્કર માયા સ્ટુડિયો અને કેનવાસ તૈયાર થઈ રહ્યું છે...');

  const width = aspectRatio === '9:16' ? 720 : 1280;
  const height = aspectRatio === '9:16' ? 1280 : 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('HTML5 2D Canvas is unavailable in this browser.');
  }

  const [mayaImg, logoImg] = await Promise.all([
    loadImage(mayaPhotoUrl),
    loadImage('/assets/voice-of-valod-zentrix-logo.svg'),
  ]);

  const cleanScript = (scriptGu || headlineGu)
    .replace(/\[.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const speechSegments = cleanScript
    .split(/(?<=[।.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const segments = speechSegments.length > 0 ? speechSegments : [headlineGu];

  const wordCount = cleanScript.split(/\s+/).filter(Boolean).length;
  const estimatedSpeechMs = Math.min(
    maxDurationSec * 1000,
    Math.max(10_000, Math.round((wordCount / 2.2) * 1000))
  );

  const canvasStream = canvas.captureStream(30);
  const { mimeType, ext } = pickSupportedRecorderMime();

  let audioCtx: AudioContext | null = null;
  let combinedStream: MediaStream = canvasStream;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = 110;
      gain.gain.value = 0.0005; // Near-silent broadcast carrier so A/V container muxes cleanly
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);
    }
  } catch {
    combinedStream = canvasStream;
  }

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 2_200_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const tickerFull =
    tickerText ||
    `🔴 બ્રેકિંગ ન્યૂઝ: ${headlineGu}   •   📍 ${location}   •   📺 વોઇસ ઓફ વાલોડ (@voiceofvalod)   •   🛡️ ${factScore}% પ્રમાણિત સમાચાર   •   `;

  let isSpeaking = false;
  let speechEnded = false;

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(`${headlineGu}. ${cleanScript}`);
      utterance.lang = 'gu-IN';
      const voice = pickGujaratiVoice();
      if (voice) utterance.voice = voice;
      utterance.rate = 0.96;
      utterance.pitch = 1.05;
      utterance.onstart = () => {
        isSpeaking = true;
      };
      utterance.onend = () => {
        speechEnded = true;
        isSpeaking = false;
      };
      utterance.onerror = () => {
        isSpeaking = false;
      };
      isSpeaking = true;
      window.speechSynthesis.speak(utterance);
    } catch {
      isSpeaking = true;
    }
  } else {
    isSpeaking = true;
  }

  const drawFrame = (elapsedMs: number) => {
    const t = elapsedMs / 1000;
    const progressRatio = Math.min(1, elapsedMs / estimatedSpeechMs);

    // 1. Broadcast Studio Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#04091a');
    bgGrad.addColorStop(0.55, '#0b1736');
    bgGrad.addColorStop(1, '#1a0818');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Studio Accent Grid Lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Top Studio Header Bar
    const topBarH = aspectRatio === '9:16' ? 92 : 76;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fillRect(0, 0, width, topBarH);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, topBarH - 3, width, 3);

    // LIVE Red Pill
    const pulseAlpha = 0.65 + 0.35 * Math.sin(t * 6);
    ctx.fillStyle = `rgba(220, 38, 38, ${pulseAlpha})`;
    ctx.beginPath();
    ctx.roundRect(28, 20, 128, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('● LIVE TV', 46, 44);

    // Channel Name
    if (logoImg) {
      ctx.drawImage(logoImg, 174, 16, 44, 44);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('વોઇસ ઓફ વાલોડ ન્યૂઝ (@voiceofvalod)', logoImg ? 230 : 176, 45);

    // Location badge right
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.5)';
    ctx.lineWidth = 1.5;
    const locW = Math.min(340, ctx.measureText(location).width + 38);
    ctx.beginPath();
    ctx.roundRect(width - locW - 24, 20, locW, 36, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.font = '600 16px "Noto Sans Gujarati", sans-serif';
    ctx.fillText(`📍 ${location}`, width - locW - 10, 44);

    const tickerH = 66;
    const bodyTop = topBarH + 22;
    const bodyBottom = height - tickerH - 18;
    const bodyH = bodyBottom - bodyTop;

    if (aspectRatio === '16:9') {
      // LEFT SIDE: Anchor Maya with speaking zoom/pulse animation
      const leftX = 34;
      const leftW = 410;
      const leftY = bodyTop;
      const leftH = bodyH;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(leftX, leftY, leftW, leftH, 22);
      ctx.clip();

      // Studio backdrop behind Maya
      const studioGrad = ctx.createLinearGradient(leftX, leftY, leftX, leftY + leftH);
      studioGrad.addColorStop(0, '#1e293b');
      studioGrad.addColorStop(1, '#090d1a');
      ctx.fillStyle = studioGrad;
      ctx.fillRect(leftX, leftY, leftW, leftH);

      // Gentle speaking zoom / pulse animation
      const speakScale = isSpeaking
        ? 1.03 + 0.045 * Math.abs(Math.sin(t * 4.2))
        : 1.0 + 0.015 * Math.sin(t * 1.8);

      if (mayaImg) {
        const imgAspect = mayaImg.width / mayaImg.height;
        const boxAspect = leftW / leftH;
        let drawW = leftW * speakScale;
        let drawH = leftH * speakScale;
        if (imgAspect > boxAspect) {
          drawH = leftH * speakScale;
          drawW = drawH * imgAspect;
        } else {
          drawW = leftW * speakScale;
          drawH = drawW / imgAspect;
        }
        const dx = leftX + (leftW - drawW) / 2;
        const dy = leftY + (leftH - drawH) / 2;
        ctx.drawImage(mayaImg, dx, dy, drawW, drawH);
      } else {
        // Clean Studio Anchor Illustration if no photo uploaded yet
        ctx.save();
        ctx.translate(leftX + leftW / 2, leftY + leftH * 0.44);
        ctx.scale(speakScale, speakScale);
        // Glow halo
        ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
        ctx.beginPath();
        ctx.arc(0, 0, 125, 0, Math.PI * 2);
        ctx.fill();
        // Shoulders (Burgundy blazer)
        ctx.fillStyle = '#881337';
        ctx.beginPath();
        ctx.ellipse(0, 130, 118, 86, 0, Math.PI, 0, false);
        ctx.lineTo(118, 220);
        ctx.lineTo(-118, 220);
        ctx.closePath();
        ctx.fill();
        // Head portrait circle
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(0, -18, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.font = '800 32px "Noto Sans Gujarati", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('માયા', 0, -8);
        ctx.textAlign = 'left';
        ctx.restore();
      }

      // Speaking Waveform Ring + Lower Third on Maya Frame
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(leftX, leftY + leftH - 72, leftW, 72);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(leftX, leftY + leftH - 72, 6, 72);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "Noto Sans Gujarati", sans-serif';
      ctx.fillText('એન્કર માયા (Anchor Maya)', leftX + 20, leftY + leftH - 40);
      ctx.fillStyle = '#34d399';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('● ON AIR • VOICE OF VALOD STUDIO', leftX + 20, leftY + leftH - 16);
      ctx.restore();

      // Frame Border pulsing with speech
      ctx.strokeStyle = isSpeaking
        ? `rgba(248, 113, 113, ${0.55 + 0.4 * Math.abs(Math.sin(t * 5))})`
        : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(leftX, leftY, leftW, leftH, 22);
      ctx.stroke();

      // RIGHT SIDE: Gujarati Breaking Headline & Script Teleprompter Box
      const rightX = leftX + leftW + 30;
      const rightW = width - rightX - 34;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rightX, leftY, rightW, leftH, 22);
      ctx.stroke();
      ctx.fill();

      // Badge
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(rightX + 28, leftY + 24, 240, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 17px "Noto Sans Gujarati", sans-serif';
      ctx.fillText('⚡ તાજા ગુજરાતી સમાચાર', rightX + 44, leftY + 47);

      // Fact-check badge
      ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.beginPath();
      ctx.roundRect(rightX + rightW - 210, leftY + 24, 182, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`🛡️ ${factScore}% VERIFIED`, rightX + rightW - 192, leftY + 47);

      // Headline Text (Right side main Gujarati HEADLINE)
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 34px "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif';
      const headLines = wrapLines(ctx, headlineGu, rightW - 56, 3);
      headLines.forEach((ln, idx) => {
        ctx.fillText(ln, rightX + 28, leftY + 108 + idx * 46);
      });

      // Divider
      const divY = leftY + 110 + headLines.length * 46 + 12;
      ctx.fillStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.fillRect(rightX + 28, divY, rightW - 56, 2);

      // Synchronized Script Subtitles
      const activeSegIdx = Math.min(
        segments.length - 1,
        Math.floor(progressRatio * segments.length)
      );
      const activeSegment = segments[activeSegIdx] || cleanScript;
      ctx.fillStyle = '#fde047';
      ctx.font = '600 24px "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif';
      const scriptLines = wrapLines(ctx, activeSegment, rightW - 56, 4);
      scriptLines.forEach((ln, idx) => {
        ctx.fillText(ln, rightX + 28, divY + 44 + idx * 36);
      });

      // Voice waveform visual bars
      const waveY = leftY + leftH - 42;
      for (let b = 0; b < 24; b++) {
        const barH = isSpeaking
          ? 6 + Math.abs(Math.sin(t * 9 + b * 0.6)) * 22
          : 5;
        ctx.fillStyle = b % 2 === 0 ? '#ef4444' : '#fbbf24';
        ctx.fillRect(rightX + 28 + b * 14, waveY - barH / 2, 8, barH);
      }
    } else {
      // 9:16 Vertical fallback layout
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 32px "Noto Sans Gujarati", sans-serif';
      const headLines = wrapLines(ctx, headlineGu, width - 64, 4);
      headLines.forEach((ln, idx) => {
        ctx.fillText(ln, 32, bodyTop + 60 + idx * 44);
      });
    }

    // BOTTOM RED SCROLLING BREAKING NEWS TICKER
    const tickerY = height - tickerH;
    const tickerGrad = ctx.createLinearGradient(0, tickerY, width, tickerY);
    tickerGrad.addColorStop(0, '#b91c1c');
    tickerGrad.addColorStop(0.5, '#dc2626');
    tickerGrad.addColorStop(1, '#991b1b');
    ctx.fillStyle = tickerGrad;
    ctx.fillRect(0, tickerY, width, tickerH);

    // Scrolling text
    ctx.save();
    ctx.font = '700 24px "Noto Sans Gujarati", "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(tickerFull).width;
    const scrollX = width - ((t * 155) % (textW + width));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tickerFull, scrollX, tickerY + 42);
    ctx.fillText(tickerFull, scrollX + textW + 120, tickerY + 42);
    ctx.restore();

    // Pinned left Breaking Badge
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, tickerY, 240, tickerH);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(237, tickerY, 3, tickerH);
    ctx.fillStyle = '#f87171';
    ctx.font = '800 22px "Noto Sans Gujarati", sans-serif';
    ctx.fillText('🔴 બ્રેકિંગ ન્યૂઝ', 20, tickerY + 42);
  };

  onProgress?.(20, 'HTML5 Canvas + Gujarati TTS વીડિયો રેકોર્ડિંગ શરૂ...');

  return new Promise<GeneratedBroadcastVideo>((resolve, reject) => {
    const startMs = performance.now();
    let rafTimer: number | null = null;
    let finished = false;

    const cleanupAndResolve = () => {
      if (finished) return;
      finished = true;
      if (rafTimer !== null) window.clearInterval(rafTimer);
      try {
        window.speechSynthesis?.cancel();
      } catch {}
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {}
      try {
        audioCtx?.close();
      } catch {}
    };

    recorder.onerror = () => {
      cleanupAndResolve();
      reject(new Error('MediaRecorder failed while recording news video.'));
    };

    recorder.onstop = () => {
      onProgress?.(95, 'વીડિયો ફાઇલ (.webm/.mp4) તૈયાર થઈ રહી છે...');
      const blob = new Blob(chunks, { type: mimeType });
      const objectUrl = URL.createObjectURL(blob);
      const durationSec = Math.max(1, Math.round((performance.now() - startMs) / 1000));
      onProgress?.(100, 'વીડિયો તૈયાર છે!');
      resolve({
        blob,
        objectUrl,
        mimeType,
        fileExtension: ext,
        durationSec,
        headlineGu,
        scriptGu: cleanScript,
      });
    };

    recorder.start(250);

    rafTimer = window.setInterval(() => {
      const elapsedMs = performance.now() - startMs;
      drawFrame(elapsedMs);
      const pct = Math.min(92, 20 + Math.round((elapsedMs / estimatedSpeechMs) * 72));
      onProgress?.(pct, 'એન્કર માયા બુલેટિન રેકોર્ડ થઈ રહ્યું છે...');

      if ((speechEnded && elapsedMs >= 6500) || elapsedMs >= estimatedSpeechMs) {
        cleanupAndResolve();
      }
    }, 33);
  });
}
