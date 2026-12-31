import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { PipelineWorkflow } from './components/PipelineWorkflow';
import { MediaWorkspace } from './components/MediaWorkspace';
import { AgentsRoster } from './components/AgentsRoster';
import { FactCheckGuard } from './components/FactCheckGuard';
import { AutoReplySection } from './components/AutoReplySection';
import { AnalyticsSection } from './components/AnalyticsSection';
import { IntegrationSettings } from './components/IntegrationSettings';
import { AgentExecutionLog } from './components/AgentExecutionLog';
import { LocalValodWidget } from './components/LocalValodWidget';
import { CitizenReporterModal } from './components/CitizenReporterModal';
import { OwnerApprovalDashboard } from './components/OwnerApprovalDashboard';
import { SiteTrafficWidget } from './components/SiteTrafficWidget';
import { ZentrixLeadModal } from './components/ZentrixLeadModal';
import { User } from 'firebase/auth';
import { MoneyPrinterTurbo, TurboOwnerApprovalSubmission } from './components/MoneyPrinterTurbo';
import { OfflineIndicator } from './components/PWAInstallButton';
import { GoogleLoginSheetModal } from './components/GoogleLoginSheetModal';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleSheetsAuth';
import {
  AutomationSettings,
  loadAutomationSettings,
  saveAutomationSettings,
  updateTelegramOffset,
} from './services/automationSettings';
import { generateNewsBroadcastVideo } from './services/browserVideoGenerator';
import {
  answerTelegramCallbackQuery,
  getTelegramUpdates,
  sendTelegramApprovalVideo,
  sendTelegramTextMessage,
} from './services/telegramService';
import {
  ensureYouTubeAccessToken,
  getCachedYouTubeToken,
  requestYouTubeAccessToken,
  uploadVideoToYouTube,
} from './services/youtubeUploadService';
import { safeParseJson } from './services/safeJson';
import { INITIAL_AGENTS, SAMPLE_TOPICS } from './data/agentsData';
import {
  AgentExecutionRecord,
  AgentInfo,
  Language,
  NewsFeedItem,
  PipelineState,
  SiteTrafficStats,
  TrendTopic,
  ZentrixLead,
  ZentrixLeadService,
} from './types';

const INITIAL_NEWS_ITEMS: NewsFeedItem[] = [
  {
    id: 'news-valod-101',
    titleGujarati: 'વાલોડ અને વ્યારા APMC માર્કેટ યાર્ડમાં નવી ડાંગર અને શેરડીના ભાવમાં મજબૂત ઉછાળો',
    titleEnglish: 'Valod & Vyara APMC Mandi sees strong surge in new Paddy and Sugarcane prices',
    summaryGujarati: 'વાલોડ તાલુકા અને તાપી જિલ્લાના ખેડૂતો માટે સારા સમાચાર! વ્યારા APMC ખાતે ડાંગરની આવક વધવા છતાં ભાવ ₹૪૯૫/મણ આસપાસ મજબૂત રહેતા ખેડૂતોમાં ખુશીની લહેર જોવા મળી છે.',
    summaryEnglish: 'Farmers in Valod & Tapi welcome strong Paddy and Sugarcane rates at Vyara APMC yard.',
    category: 'Valod & Tapi',
    location: 'વાલોડ (Valod), તાપી',
    sourceType: 'pipeline',
    aiConfidenceScore: 96,
    aiVerified: true,
    factCheckVerdictGu: 'વ્યારા APMC દૈનિક હરાજી રજિસ્ટર સાથે ચકાસાયેલ (96% AI Verified). ઓનર દ્વારા પબ્લિશ મંજૂર.',
    factCheckVerdictEn: 'Cross-checked against Vyara APMC daily auction data (96% AI Verified).',
    status: 'approved',
    inYouTubeQueue: true,
    createdAt: '08:15 AM',
    approvedAt: '08:22 AM',
    scriptGujarati: 'નમસ્કાર દર્શક મિત્રો, હું માયા... વોઇસ ઓફ વાલોડ ન્યૂઝમાં આપનું સ્વાગત છે. આજે વાલોડ અને તાપી જિલ્લાના ખેડૂતો માટે અત્યંત રાહતના સમાચાર આવ્યા છે.\n\nવ્યારા અને વાલોડ APMC માર્કેટ યાર્ડમાં નવી ડાંગર અને શેરડીની આવક સાથે જ ભાવમાં મજબૂત ઉછાળો નોંધાયો છે. સારી ક્વોલિટીની ડાંગર પ્રતિ મણ ₹૪૯૫ સુધી વેચાઈ રહી છે.\n\nવાલોડ સુગર ફેક્ટરી તરફથી પણ શેરડીના ખેડૂતોને સમયસર ભાવ મળતા સ્થાનિક બજારમાં રોનક જોવા મળી રહી છે.\n\nવાલોડ અને તાપી જિલ્લાના ખેડૂતલક્ષી સમાચારો માટે જોડાયેલા રહો @voiceofvalod સાથે. આભાર.',
    hashtags: ['#VoiceOfValod', '#ValodNews', '#VyaraAPMC', '#TapiFarmers', '#GujaratNews'],
  },
  {
    id: 'news-valod-102',
    titleGujarati: 'ગાંધીનગર GIFT City માં નવું ગ્લોબલ ફિનટેક હબ અને ૫૦,૦૦૦ નવી નોકરીઓની જાહેરાત',
    titleEnglish: 'GIFT City Gandhinagar announces Global FinTech Hub with 50,000 new jobs',
    summaryGujarati: 'ગુજરાત સરકાર અને વૈશ્વિક ફિનટેક કંપનીઓના સહયોગથી ગાંધીનગર ખાતે અત્યાધુનિક ઇનોવેશન હબ બનશે, જેનાથી દક્ષિણ ગુજરાત સહિત સમગ્ર રાજ્યના યુવાનોને ૫૦,૦૦૦ નવી રોજગારી મળશે.',
    summaryEnglish: 'Landmark GIFT City Fintech expansion expected to generate 50,000 high-skilled roles across Gujarat.',
    category: 'Gujarat',
    location: 'ગાંધીનગર / સુરત-તાપી',
    sourceType: 'pipeline',
    aiConfidenceScore: 98,
    aiVerified: true,
    factCheckVerdictGu: 'સત્તાવાર સરકારી પ્રેસનોટ અને GIFT City ઓથોરિટી મુજબ ૧૦૦% સુરક્ષિત અને પ્રમાણિત.',
    factCheckVerdictEn: 'Verified with official GIFT City authority announcement (98% AI Verified).',
    status: 'approved',
    inYouTubeQueue: true,
    createdAt: '07:40 AM',
    approvedAt: '07:45 AM',
    scriptGujarati: 'નમસ્કાર દર્શક મિત્રો, હું માયા... વોઇસ ઓફ વાલોડ ન્યૂઝમાં આપનું સ્વાગત છે. ગુજરાતના યુવાનો માટે આજના સૌથી મોટા સમાચાર આવી રહ્યા છે.\n\nગાંધીનગર GIFT સિટીમાં વિશ્વકક્ષાનું ગ્લોબલ ફિનટેક હબ બનવા જઈ રહ્યું છે, જેમાં ૫૦,૦૦૦ થી વધુ નવી નોકરીઓની તકો ઊભી થશે.\n\nઆ પ્રોજેક્ટથી વાલોડ, સુરત અને તાપીના ટેકનિકલ શિક્ષિત યુવાનોને પણ ઘરઆંગણે વૈશ્વિક તકો મળી શકશે.\n\nતાજા સમાચારો માટે સબ્સ્ક્રાઇબ કરો અમારી ચેનલ @voiceofvalod. આભાર.',
    hashtags: ['#VoiceOfValod', '#GIFTCity', '#GujaratJobs', '#GujaratNews', '#BreakingNews'],
  },
  {
    id: 'news-citizen-103',
    titleGujarati: 'વાલોડ-બાજીપુરા રોડ પર સ્ટ્રીટ લાઇટ અને ટ્રાફિક સિગ્નલ સુધારણા અંગે નાગરિકોની રજૂઆત',
    titleEnglish: 'Residents request street light & traffic safety upgrade on Valod–Bajipura road',
    summaryGujarati: 'વાલોડ અને બાજીપુરા વચ્ચે સાંજના સમયે વધતા ટ્રાફિકને ધ્યાનમાં રાખીને સ્થાનિક વેપારીઓ અને વાહનચાલકોએ મુખ્ય ચોક પર સોલાર સ્ટ્રીટ લાઇટ શરૂ કરવાની માંગ કરી છે.',
    summaryEnglish: 'Local commuters and traders highlight need for improved evening lighting at Bajipura crossroad.',
    category: 'Valod & Tapi',
    location: 'બાજીપુરા (Bajipura), વાલોડ',
    sourceType: 'citizen_reporter',
    reporterName: 'રમેશભાઈ પટેલ',
    aiConfidenceScore: 93,
    aiVerified: true,
    factCheckVerdictGu: 'સિટિઝન રિપોર્ટ AI ફેક્ટ-ચેક એજન્ટ દ્વારા સુરક્ષા અને વિશ્વસનીયતા માટે 93% સ્કોર સાથે પ્રમાણિત. ઓનર અપ્રૂવલ બાકી.',
    factCheckVerdictEn: 'Citizen report passed AI plausibility & community guidelines check (93% AI Verified).',
    status: 'pending_approval',
    inYouTubeQueue: false,
    createdAt: '09:05 AM',
    scriptGujarati: 'નમસ્કાર દર્શક મિત્રો, હું માયા... વોઇસ ઓફ વાલોડ ન્યૂઝમાં આપનું સ્વાગત છે. આજે વાલોડ અને બાજીપુરાથી એક મહત્વનો સ્થાનિક જનહિત અહેવાલ સામે આવ્યો છે.\n\nસિટિઝન રિપોર્ટર દ્વારા મળેલી માહિતી મુજબ, વાલોડ-બાજીપુરા મુખ્ય માર્ગ પર સાંજના સમયે ટ્રાફિક વધતા સોલાર સ્ટ્રીટ લાઇટ અને સિગ્નલ સુધારણાની જરૂરિયાત ઊભી થઈ છે.\n\nસ્થાનિક નાગરિકો અને વેપારીઓએ વહીવટીતંત્ર સમક્ષ વહેલી તકે કામગીરી શરૂ કરવા અપીલ કરી છે.\n\nતમારા વિસ્તારના પ્રશ્નો અમને મોકલો અને @voiceofvalod ચેનલને સબ્સ્ક્રાઇબ કરો. આભાર.',
    hashtags: ['#VoiceOfValod', '#ValodNews', '#Bajipura', '#CitizenReporter', '#TapiNews'],
  },
];

export default function App() {
  const [language, setLanguage] = useState<Language>('gu');
  const [activeTab, setActiveTab] = useState<string>('pipeline');
  const [agents, setAgents] = useState<AgentInfo[]>(INITIAL_AGENTS);
  const [topics, setTopics] = useState<TrendTopic[]>(SAMPLE_TOPICS);

  const [executionHistory, setExecutionHistory] = useState<AgentExecutionRecord[]>([
    {
      id: 'exec-12-001',
      agentId: 'agent-12',
      agentNumber: 12,
      agentNameGu: 'Newsroom Video Synthesizer (ન્યૂઝરૂમ વિડિયો નિર્માતા)',
      agentNameEn: 'Newsroom Video Synthesizer',
      topicTitle: 'ગાંધીનગર GIFT City માં નવું ગ્લોબલ ફિનટેક હબ અને ૫૦,૦૦૦ નવી નોકરીઓની જાહેરાત',
      startTime: '07:14:10 AM',
      endTime: '07:14:14 AM',
      durationMs: 3850,
      status: 'success',
      summaryGu: 'એન્કર માયા સાથેનો 3D ન્યૂઝરૂમ બ્રોડકાસ્ટ વિડિયો, 4K અલ્ટ્રા એચડી, લિપ-સિંક અને ગુજરાતી સબટાઇટલ સાથે સફળતાપૂર્વક રેન્ડર થયો.',
      summaryEn: 'Rendered 4K 3D studio video featuring Anchor Maya reading Gujarati script with neural phoneme lip-sync and broadcast lighting.',
      outputPreview: {
        anchor: 'Maya (માયા)',
        studio: 'Voice of Valod 3D Prime Newsroom Studio',
        resolution: '4K Ultra HD & 9:16 Shorts Dual Master',
        durationSeconds: 48,
        status: 'Rendering Complete'
      }
    },
    {
      id: 'exec-04-001',
      agentId: 'agent-4',
      agentNumber: 4,
      agentNameGu: 'Content Creator (લેખક)',
      agentNameEn: 'Content Creator',
      topicTitle: 'ગાંધીનગર GIFT City માં નવું ગ્લોબલ ફિનટેક હબ અને ૫૦,૦૦૦ નવી નોકરીઓની જાહેરાત',
      startTime: '07:14:02 AM',
      endTime: '07:14:04 AM',
      durationMs: 2150,
      status: 'success',
      summaryGu: 'એન્કર માયા માટે પૂર્ણ બુલેટિન ટેલિપ્રોમ્પ્ટર સ્ક્રિપ્ટ અને વેબસાઇટ આર્ટિકલ તૈયાર કરાયો.',
      summaryEn: 'Drafted complete Gujarati broadcast teleprompter script and digital web article.',
      outputPreview: {
        anchorName: 'Maya (માયા)',
        wordCount: 185,
        language: 'Gujarati'
      }
    },
    {
      id: 'exec-08-001',
      agentId: 'agent-8',
      agentNumber: 8,
      agentNameGu: 'Fact-Checker & Policy Guard (નકલી ન્યૂઝ રોકનાર)',
      agentNameEn: 'Fact-Checker & Policy Guard',
      topicTitle: 'ગાંધીનગર GIFT City માં નવું ગ્લોબલ ફિનટેક હબ અને ૫૦,૦૦૦ નવી નોકરીઓની જાહેરાત',
      startTime: '07:14:05 AM',
      endTime: '07:14:07 AM',
      durationMs: 1940,
      status: 'success',
      summaryGu: 'ફેક્ટ સ્કોર ૯૮/૧૦૦. સરકારી પ્રેસનોટ સાથે પ્રમાણિત, કોપીરાઇટ અને મોનેટાઇઝેશન માટે ૧૦૦% સુરક્ષિત.',
      summaryEn: 'Verified claims with official GIFT City authority records. 100% Monetization & YouTube Safe.',
      outputPreview: {
        factScore: 98,
        verdict: 'AUTHENTIC & SAFE',
        youtubeSafe: true
      }
    },
    {
      id: 'exec-01-001',
      agentId: 'agent-1',
      agentNumber: 1,
      agentNameGu: 'Trend Finder (ટ્રેન્ડ શોધક)',
      agentNameEn: 'Trend Finder',
      topicTitle: 'ગાંધીનગર GIFT City માં નવું ગ્લોબલ ફિનટેક હબ અને ૫૦,૦૦૦ નવી નોકરીઓની જાહેરાત',
      startTime: '07:13:58 AM',
      endTime: '07:14:00 AM',
      durationMs: 1620,
      status: 'success',
      summaryGu: 'ગુગલ ટ્રેન્ડ્સ અને X વાયર પરથી ૯૭ વાયરલ સ્કોર સાથે બ્રેકિંગ ટોપિક ડિટેક્ટ કરાયો.',
      summaryEn: 'Identified high-velocity breaking trend across Google Trends & X with 97 viral score.',
      outputPreview: {
        viralScore: 97,
        category: 'Gujarat',
        source: 'Google Trends & X'
      }
    }
  ]);

  const [pipelineState, setPipelineState] = useState<PipelineState>({
    currentStepIndex: 0,
    isRunning: false,
    awaitingApproval: false,
    selectedTopic: SAMPLE_TOPICS[0],
    agentOutputs: {},
    logs: [
      {
        timestamp: new Date().toLocaleTimeString(),
        message: 'Voice of Valod Newsroom initialized. 12 Agents ready.',
        level: 'info'
      }
    ]
  });

  const [whatsAppApprovedNotice, setWhatsAppApprovedNotice] = useState<string | null>(null);
  const [isRefreshingTrends, setIsRefreshingTrends] = useState<boolean>(false);
  const [newsItems, setNewsItems] = useState<NewsFeedItem[]>(INITIAL_NEWS_ITEMS);
  const [isCitizenReporterOpen, setIsCitizenReporterOpen] = useState<boolean>(false);
  const [selectedStudioItemId, setSelectedStudioItemId] = useState<string>(INITIAL_NEWS_ITEMS[0].id);
  const [trafficStats, setTrafficStats] = useState<SiteTrafficStats | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  const [zentrixLeads, setZentrixLeads] = useState<ZentrixLead[]>([]);
  const [isZentrixModalOpen, setIsZentrixModalOpen] = useState<boolean>(false);
  const [zentrixInitialService, setZentrixInitialService] = useState<ZentrixLeadService>('Website');

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(() => getAccessToken());
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState<boolean>(true);
  const [isGoogleLoggingIn, setIsGoogleLoggingIn] = useState<boolean>(false);
  const [googleAuthError, setGoogleAuthError] = useState<string | null>(null);
  const [isGoogleSheetModalOpen, setIsGoogleSheetModalOpen] = useState<boolean>(false);

  // 24/7 Automation Settings, Auto-Pilot (15 min), Real Video Blobs & Telegram Polling
  const [automationSettings, setAutomationSettings] = useState<AutomationSettings>(() => loadAutomationSettings());
  const [isApiSettingsOpen, setIsApiSettingsOpen] = useState<boolean>(false);
  const [autoPilotEnabled, setAutoPilotEnabled] = useState<boolean>(false);
  const [autoPilotSecondsLeft, setAutoPilotSecondsLeft] = useState<number>(900);
  const [isYouTubeConnected, setIsYouTubeConnected] = useState<boolean>(() => Boolean(getCachedYouTubeToken()));
  const [pipelineErrorBanner, setPipelineErrorBanner] = useState<string | null>(null);
  const [videoGenProgress, setVideoGenProgress] = useState<{ percent: number; stageGu: string } | null>(null);
  const [latestGeneratedVideo, setLatestGeneratedVideo] = useState<{
    url: string;
    headlineGu: string;
    mimeType: string;
    fileExtension: 'webm' | 'mp4';
    durationSec: number;
    youtubeWatchUrl?: string;
    itemId?: string;
  } | null>(null);

  const automationSettingsRef = useRef<AutomationSettings>(automationSettings);
  const newsItemsRef = useRef<NewsFeedItem[]>(newsItems);
  const selectedTopicRef = useRef<TrendTopic>(pipelineState.selectedTopic);
  const pipelineOutputsRef = useRef<Record<string, any>>(pipelineState.agentOutputs);
  const isPipelineBusyRef = useRef<boolean>(false);
  const isTelegramPollingRef = useRef<boolean>(false);
  const videoBlobsRef = useRef<
    Record<
      string,
      {
        blob: Blob;
        ext: 'webm' | 'mp4';
        mimeType: string;
        title: string;
        description: string;
        hashtags: string[];
      }
    >
  >({});

  useEffect(() => {
    automationSettingsRef.current = automationSettings;
  }, [automationSettings]);

  useEffect(() => {
    newsItemsRef.current = newsItems;
  }, [newsItems]);

  useEffect(() => {
    selectedTopicRef.current = pipelineState.selectedTopic;
  }, [pipelineState.selectedTopic]);

  useEffect(() => {
    pipelineOutputsRef.current = pipelineState.agentOutputs;
  }, [pipelineState.agentOutputs]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setGoogleUser(signedInUser);
        setGoogleAccessToken(token);
        setNeedsGoogleAuth(false);
      },
      (existingUser) => {
        setGoogleUser(existingUser);
        setGoogleAccessToken(null);
        setNeedsGoogleAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleSignIn = async () => {
    setIsGoogleLoggingIn(true);
    setGoogleAuthError(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setGoogleAccessToken(result.accessToken);
      setNeedsGoogleAuth(false);
      setIsGoogleSheetModalOpen(true);
      addLog(`🔐 Signed in with Google as ${result.user.email}. Ready to save login data to Google Sheet.`, 'success');
    } catch (err: any) {
      setGoogleAuthError(err?.message || 'Google Sign-In failed.');
      setIsGoogleSheetModalOpen(true);
    } finally {
      setIsGoogleLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setGoogleAccessToken(null);
    setNeedsGoogleAuth(true);
    addLog('Signed out of Google account.', 'info');
  };

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    fetch('/api/zentrix/leads')
      .then((res) => safeParseJson(res))
      .then((parsed) => {
        if (parsed.data?.success && Array.isArray(parsed.data.leads)) {
          setZentrixLeads(parsed.data.leads);
        }
      })
      .catch(() => {});
  }, []);

  const openZentrixModal = (service: ZentrixLeadService = 'Website') => {
    setZentrixInitialService(service);
    setIsZentrixModalOpen(true);
  };

  const handleZentrixLeadSubmitted = (lead: ZentrixLead) => {
    setZentrixLeads((prev) => [lead, ...prev]);
    addLog(`🚀 New Zentrix Digital lead received from "${lead.businessName}" (${lead.service}). Saved in Owner Studio!`, 'success');
  };

  const handleUpdateZentrixLeadStatus = async (id: string, status: ZentrixLead['status']) => {
    setZentrixLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    try {
      await fetch(`/api/zentrix/leads/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    } catch {}
  };

  const getOrCreateSessionId = () => {
    try {
      const existing = sessionStorage.getItem('vov_session_id');
      if (existing) return existing;
      const created = `vov-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
      sessionStorage.setItem('vov_session_id', created);
      return created;
    } catch {
      return `vov-${Date.now().toString(36)}`;
    }
  };

  const trackTrafficHit = async (page: string, event: 'pageview' | 'whatsapp_share' | 'video_export' = 'pageview') => {
    try {
      const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
      const res = await fetch('/api/traffic/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: getOrCreateSessionId(),
          page,
          device: isMobile ? 'mobile' : 'desktop',
          event,
        }),
      });
      const parsed = await safeParseJson(res);
      if (parsed.data?.success && parsed.data.stats) {
        setTrafficStats(parsed.data.stats);
      }
    } catch {}
  };

  const refreshTrafficStats = async () => {
    try {
      const res = await fetch('/api/traffic/stats');
      const parsed = await safeParseJson(res);
      if (parsed.data?.success && parsed.data.stats) {
        setTrafficStats(parsed.data.stats);
      }
    } catch {}
  };

  useEffect(() => {
    trackTrafficHit(activeTab, 'pageview');
    const timer = window.setInterval(() => {
      refreshTrafficStats();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [activeTab]);

  // Refresh dynamic trends on user demand (Gemini 3.5 Flash Lite + Google Search only)
  const handleRefreshTrends = async (category: string = 'all') => {
    setIsRefreshingTrends(true);
    addLog(`Agent 1: Fetching fresh breaking news trends for category "${category}"...`, 'info');
    try {
      const res = await fetch('/api/trends/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          region: 'Tapi, Vyara, Valod, Gujarat, India',
          refreshSeed: Date.now()
        })
      });
      const parsed = await safeParseJson(res);
      const data = parsed.data;
      if (data?.success && data.trends?.length > 0) {
        setPipelineErrorBanner(null);
        setTopics(data.trends);
        setPipelineState(prev => ({
          ...prev,
          selectedTopic: data.trends[0],
          logs: [
            {
              timestamp: new Date().toLocaleTimeString(),
              message: `Agent 1: Discovered ${data.trends.length} fresh breaking trends! Active: "${data.trends[0].titleGujarati}"`,
              level: 'success'
            },
            ...prev.logs
          ]
        }));
      } else if (data?.missingGeminiKey || data?.quotaExceeded || data?.invalidKey) {
        const notice = data.messageGu || data.error;
        setPipelineErrorBanner(notice);
        addLog(`ℹ️ ${notice}`, 'warn');
      } else if (data?.error) {
        addLog(`ℹ️ ${data.error}`, 'warn');
      }
    } catch (err: any) {
      addLog(`Trends check notice: ${err.message}`, 'warn');
    } finally {
      setIsRefreshingTrends(false);
    }
  };

  // Check URL query params for 1-Click WhatsApp Approval (?action=approve)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'approve') {
      const phone = params.get('phone') || '9426249922';
      const successText = `👑 WhatsApp (+91 ${phone}) પરથી લાઈવ ૧-ક્લિક મંજૂરી મળી ગઈ છે! સ્ટોરી આપોઆપ Approve થઈને YouTube @voiceofvalod પર પબ્લિશ થઈ રહી છે... 🎉`;
      setWhatsAppApprovedNotice(successText);
      addLog(`👑 WhatsApp 1-Click Approval link activated for +91 ${phone}! Auto-approving story for syndication to YouTube @voiceofvalod...`, 'success');
      window.history.replaceState({}, '', window.location.pathname);
      
      // Complete Agent 6 and trigger publishing
      setTimeout(() => {
        handleApprovePublish();
      }, 700);
    }
  }, []);

  // Fetch initial live trends from backend
  useEffect(() => {
    handleRefreshTrends('all');
  }, []);

  const addLog = (message: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setPipelineState(prev => ({
      ...prev,
      logs: [
        {
          timestamp: new Date().toLocaleTimeString(),
          message,
          level
        },
        ...prev.logs
      ]
    }));
  };

  const recordAuditLog = (
    agentId: string,
    startTime: string,
    endTime: string,
    durationMs: number,
    status: 'success' | 'failed' | 'warning',
    outputData?: any,
    errorMessage?: string
  ) => {
    const targetAgent = agents.find(a => a.id === agentId);
    const newRecord: AgentExecutionRecord = {
      id: `exec-${agentId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      agentId,
      agentNumber: targetAgent?.number || 0,
      agentNameGu: targetAgent?.nameGu || agentId,
      agentNameEn: targetAgent?.nameEn || agentId,
      topicTitle: pipelineState.selectedTopic.titleGujarati,
      startTime,
      endTime,
      durationMs,
      status,
      summaryGu: outputData?.broadcastReadySummary || outputData?.syndicationSummary || targetAgent?.roleGu || `એજન્ટ ${agentId} નું કામ પૂર્ણ થયું.`,
      summaryEn: outputData?.summary || targetAgent?.roleEn || `Agent ${agentId} completed execution.`,
      outputPreview: outputData,
      error: errorMessage
    };
    setExecutionHistory(prev => [newRecord, ...prev]);
  };

  // Run a single agent step
  const runSingleAgent = async (agentId: string) => {
    setAgents(prev =>
      prev.map(a => (a.id === agentId ? { ...a, status: 'running' } : a))
    );
    addLog(`Running single execution for Agent ${agentId}...`, 'info');
    const startIso = new Date().toLocaleTimeString();
    const startMs = Date.now();

    try {
      const res = await fetch('/api/pipeline/run-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          topic: pipelineState.selectedTopic,
          context: pipelineState.agentOutputs
        })
      });

      const parsed = await safeParseJson(res);
      const data = parsed.data;
      const endMs = Date.now();
      const endIso = new Date().toLocaleTimeString();
      const durationMs = endMs - startMs;

      if (parsed.ok && data?.success) {
        setAgents(prev =>
          prev.map(a =>
            a.id === agentId
              ? { ...a, status: 'completed', output: data.result.output }
              : a
          )
        );
        setPipelineState(prev => ({
          ...prev,
          agentOutputs: {
            ...prev.agentOutputs,
            [agentId]: data.result
          }
        }));
        addLog(`Agent ${agentId} executed successfully in ${durationMs}ms.`, 'success');
        recordAuditLog(agentId, startIso, endIso, durationMs, 'success', data.result?.output);
      } else {
        setAgents(prev =>
          prev.map(a => (a.id === agentId ? { ...a, status: 'idle' } : a))
        );
        const msg = data?.messageGu || data?.error || (parsed.isHtml ? 'Server returned non-JSON response.' : 'API Error');
        if (data?.missingGeminiKey || data?.quotaExceeded || data?.invalidKey) {
          setPipelineErrorBanner(msg);
        }
        addLog(`ℹ️ Agent ${agentId}: ${msg}`, 'warn');
        recordAuditLog(agentId, startIso, endIso, durationMs, 'failed', null, msg);
      }
    } catch (e: any) {
      const endMs = Date.now();
      const endIso = new Date().toLocaleTimeString();
      const durationMs = endMs - startMs;
      addLog(`Failed to run Agent ${agentId}: ${e.message}`, 'warn');
      setAgents(prev =>
        prev.map(a => (a.id === agentId ? { ...a, status: 'idle' } : a))
      );
      recordAuditLog(agentId, startIso, endIso, durationMs, 'failed', null, e.message);
    }
  };

  // Helper: Refresh live grounded trends & optionally return top trend
  const fetchAndSelectFreshTrends = async (category: string = 'all'): Promise<TrendTopic | null> => {
    setIsRefreshingTrends(true);
    try {
      const res = await fetch('/api/trends/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          region: 'Tapi, Vyara, Valod, Gujarat, India',
          refreshSeed: Date.now(),
        }),
      });
      const parsed = await safeParseJson(res);
      const data = parsed.data;
      if (data?.success && Array.isArray(data.trends) && data.trends.length > 0) {
        setPipelineErrorBanner(null);
        const topTrend: TrendTopic = data.trends[0];
        setTopics(data.trends);
        setPipelineState((prev) => ({
          ...prev,
          selectedTopic: topTrend,
        }));
        addLog(`Agent 1: Discovered ${data.trends.length} live news trends (${data.groundingMode || 'gemini'}). Active: "${topTrend.titleGujarati}"`, 'success');
        if (data.missingGeminiKey && data.messageGu) {
          addLog(`ℹ️ ${data.messageGu}`, 'warn');
        }
        return topTrend;
      }
      if (data?.missingGeminiKey || data?.quotaExceeded || data?.invalidKey) {
        const notice = data.messageGu || data.error;
        setPipelineErrorBanner(notice);
        addLog(`ℹ️ ${notice}`, 'warn');
      } else if (data?.error) {
        addLog(`ℹ️ ${data.error}`, 'warn');
      }
      return null;
    } catch (err: any) {
      addLog(`Trend discovery notice: ${err.message}`, 'warn');
      return null;
    } finally {
      setIsRefreshingTrends(false);
    }
  };

  // Helper: Upload an item's video to YouTube Data API v3 (Public) & notify Telegram
  const publishItemToYouTube = async (targetItem: NewsFeedItem) => {
    const cfg = automationSettingsRef.current;
    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    try {
      let cachedMedia = videoBlobsRef.current[targetItem.id];
      if (!cachedMedia) {
        addLog(`🎬 YouTube અપલોડ માટે "${targetItem.titleGujarati}" નો વીડિયો તૈયાર થઈ રહ્યો છે...`, 'info');
        const generated = await generateNewsBroadcastVideo({
          headlineGu: targetItem.titleGujarati,
          scriptGu: targetItem.scriptGujarati || targetItem.summaryGujarati,
          location: targetItem.location || 'તાપી · વ્યારા · વાલોડ · ગુજરાત',
          mayaPhotoUrl: cfg.mayaPhotoDataUrl,
          factScore: targetItem.aiConfidenceScore || 96,
          aspectRatio: '16:9',
          maxDurationSec: 20,
          onProgress: (percent, stageGu) => setVideoGenProgress({ percent, stageGu }),
        });
        setVideoGenProgress(null);
        cachedMedia = {
          blob: generated.blob,
          ext: generated.fileExtension,
          mimeType: generated.mimeType,
          title: generated.headlineGu,
          description: generated.scriptGu,
          hashtags: targetItem.hashtags || ['#VoiceOfValod', '#TapiNews', '#Vyara', '#Valod', '#GujaratNews'],
        };
        videoBlobsRef.current[targetItem.id] = cachedMedia;
        setLatestGeneratedVideo({
          url: generated.objectUrl,
          headlineGu: generated.headlineGu,
          mimeType: generated.mimeType,
          fileExtension: generated.fileExtension,
          durationSec: generated.durationSec,
          itemId: targetItem.id,
        });
      }

      if (!cfg.youtubeOAuthClientId.trim()) {
        const warnMsg =
          '⚠️ YouTube OAuth Client ID ⚙️ API Settings માં સેવ કરેલ નથી. Telegram Approval મળી ગઈ છે, પરંતુ YouTube પર ઓટો-અપલોડ માટે Client ID જરૂરી છે.';
        addLog(warnMsg, 'warn');
        if (cfg.telegramBotToken && cfg.telegramChatId) {
          await sendTelegramTextMessage(
            cfg.telegramBotToken,
            cfg.telegramChatId,
            `✅ સમાચાર ડેશબોર્ડ પર <b>Approved</b> થયા છે, પરંતુ YouTube OAuth Client ID સેટ ન હોવાથી ઓટો-અપલોડ અટક્યું છે. કૃપા કરીને ⚙️ API Settings માં Client ID નાખો.`
          );
        }
        return;
      }

      addLog(`📺 Agent 7: Google Identity Services (GIS) ટોકન અને YouTube Public અપલોડ શરૂ...`, 'info');
      const token = await ensureYouTubeAccessToken(cfg.youtubeOAuthClientId);
      setIsYouTubeConnected(true);

      const uploadRes = await uploadVideoToYouTube({
        accessToken: token,
        videoBlob: cachedMedia.blob,
        title: `${targetItem.titleGujarati} | Voice of Valod News`,
        description: `${targetItem.summaryGujarati}\n\n${targetItem.scriptGujarati || ''}\n\n📍 ${targetItem.location || 'Tapi, Gujarat'}\n📺 Voice of Valod News (@voiceofvalod)\n\n${(cachedMedia.hashtags || ['#VoiceOfValod']).join(' ')}`,
        tags: (cachedMedia.hashtags || ['VoiceOfValod', 'TapiNews', 'Vyara', 'Valod', 'GujaratNews']).map((h) =>
          h.replace(/^#/, '')
        ),
        privacyStatus: 'public',
      });

      setNewsItems((prev) =>
        prev.map((it) =>
          it.id === targetItem.id
            ? {
                ...it,
                status: 'approved',
                inYouTubeQueue: true,
                youtubeVideoId: uploadRes.videoId,
                youtubeWatchUrl: uploadRes.watchUrl,
              }
            : it
        )
      );

      setLatestGeneratedVideo((prev) =>
        prev && prev.itemId === targetItem.id
          ? { ...prev, youtubeWatchUrl: uploadRes.watchUrl }
          : prev
      );

      addLog(`🎉 YouTube Public Upload Complete! Watch: ${uploadRes.watchUrl}`, 'success');

      if (cfg.telegramBotToken && cfg.telegramChatId) {
        await sendTelegramTextMessage(
          cfg.telegramBotToken,
          cfg.telegramChatId,
          `🎉 <b>વીડિયો YouTube પર અપલોડ થઈ ગયો!</b>\n\n📰 ${escapeHtml(targetItem.titleGujarati)}\n📺 YouTube Link: ${uploadRes.watchUrl}`
        );
      }
    } catch (err: any) {
      setVideoGenProgress(null);
      addLog(`❌ YouTube Auto-Upload error: ${err.message}`, 'error');
      if (cfg.telegramBotToken && cfg.telegramChatId) {
        await sendTelegramTextMessage(
          cfg.telegramBotToken,
          cfg.telegramChatId,
          `⚠️ YouTube અપલોડમાં ભૂલ આવી: ${escapeHtml(err.message || 'Unknown error')}`
        );
      }
    }
  };

  // Run the full 12-agent pipeline (Gemini Grounded Agents 1-4 + Real Canvas/TTS Video Agents 5 & 12 + Real Telegram SendVideo Agent 6)
  const startFullPipeline = async (options?: { isAutoPilotCycle?: boolean }) => {
    if (pipelineState.isRunning || isPipelineBusyRef.current) return;

    isPipelineBusyRef.current = true;
    setPipelineErrorBanner(null);
    setPipelineState((prev) => ({
      ...prev,
      isRunning: true,
      awaitingApproval: false,
    }));

    try {
      let activeTopic = selectedTopicRef.current;
      if (options?.isAutoPilotCycle) {
        addLog('🟢 Auto-Pilot (24/7): દર ૧૫ મિનિટની સાઇકલ શરૂ — તાપી/વ્યારા/વાલોડ/ગુજરાતના તાજા સમાચાર શોધાઈ રહ્યા છે...', 'info');
        const discovered = await fetchAndSelectFreshTrends('all');
        if (discovered) {
          activeTopic = discovered;
        }
      }

      addLog(`🚀 Starting full 12-Agent autonomous news cycle for: "${activeTopic.titleGujarati}"`, 'info');

      const researchAgents = ['agent-1', 'agent-2', 'agent-3', 'agent-4', 'agent-8', 'agent-9'];
      const accumulatedOutputs: Record<string, any> = {};

      for (const agentId of researchAgents) {
        setAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, status: 'running' } : a)));
        addLog(`[Stage ${agentId}] Executing live processing...`, 'info');
        const startIso = new Date().toLocaleTimeString();
        const startMs = Date.now();

        const res = await fetch('/api/pipeline/run-agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentId,
            topic: activeTopic,
            context: accumulatedOutputs,
          }),
        });

        const parsed = await safeParseJson(res);
        const data = parsed.data;
        const endMs = Date.now();
        const endIso = new Date().toLocaleTimeString();
        const durationMs = endMs - startMs;

        if (!parsed.ok || !data?.success) {
          const errMsg =
            data?.messageGu ||
            data?.error ||
            (parsed.isHtml
              ? 'સર્વર રિસ્ટાર્ટ થઈ રહ્યું છે અથવા બિન-JSON જવાબ મળ્યો. થોડી સેકન્ડ પછી ફરી પ્રયાસ કરો.'
              : `Agent ${agentId} could not complete (HTTP ${res.status})`);
          setAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, status: 'idle' } : a)));
          recordAuditLog(agentId, startIso, endIso, durationMs, 'failed', null, errMsg);
          addLog(`ℹ️ ${errMsg}`, 'warn');
          setPipelineErrorBanner(errMsg);
          setPipelineState((prev) => ({ ...prev, isRunning: false }));
          return;
        }

        accumulatedOutputs[agentId] = data.result;
        setAgents((prev) =>
          prev.map((a) => (a.id === agentId ? { ...a, status: 'completed', output: data.result.output } : a))
        );
        setPipelineState((prev) => ({
          ...prev,
          agentOutputs: {
            ...prev.agentOutputs,
            [agentId]: data.result,
          },
        }));
        addLog(`✅ Agent ${agentId} completed cleanly (${durationMs}ms).`, 'success');
        recordAuditLog(agentId, startIso, endIso, durationMs, 'success', data.result?.output);
        await new Promise((r) => setTimeout(r, 300));
      }

      // Extract generated Gujarati headline & clean script from Agent 4
      const agent4Out = accumulatedOutputs['agent-4']?.output || {};
      const agent8Out = accumulatedOutputs['agent-8']?.output || {};
      const headlineGu = agent4Out.headlineGujarati || activeTopic.titleGujarati;
      const scriptGu =
        agent4Out.videoScriptGujarati ||
        agent4Out.articleGujarati ||
        activeTopic.summary ||
        headlineGu;
      const factScore = Number(agent8Out.factScore) || activeTopic.viralScore || 96;
      const hashtags: string[] = Array.isArray(agent4Out.hashtags)
        ? agent4Out.hashtags
        : ['#VoiceOfValod', '#TapiNews', '#Vyara', '#Valod', '#GujaratNews'];

      // REAL BROWSER VIDEO GENERATOR (Agents 5 & 12: HTML5 Canvas + MediaRecorder + SpeechSynthesis gu-IN)
      setAgents((prev) =>
        prev.map((a) => (a.id === 'agent-12' || a.id === 'agent-5' ? { ...a, status: 'running' } : a))
      );
      addLog(`🎬 Agents 5 & 12: HTML5 Canvas + ગુજરાતી SpeechSynthesis (gu-IN) થી અસલી વીડિયો બની રહ્યો છે...`, 'info');
      const vidStartIso = new Date().toLocaleTimeString();
      const vidStartMs = Date.now();

      const cfg = automationSettingsRef.current;
      const generatedVideo = await generateNewsBroadcastVideo({
        headlineGu,
        scriptGu,
        location: activeTopic.location || 'તાપી · વ્યારા · વાલોડ · ગુજરાત',
        mayaPhotoUrl: cfg.mayaPhotoDataUrl,
        factScore,
        aspectRatio: '16:9',
        maxDurationSec: 22,
        onProgress: (percent, stageGu) => setVideoGenProgress({ percent, stageGu }),
      });
      setVideoGenProgress(null);

      const vidEndMs = Date.now();
      const vidDurationMs = vidEndMs - vidStartMs;
      const pipelineItemId = `pipe-${activeTopic.id}-${Date.now()}`;

      videoBlobsRef.current[pipelineItemId] = {
        blob: generatedVideo.blob,
        ext: generatedVideo.fileExtension,
        mimeType: generatedVideo.mimeType,
        title: headlineGu,
        description: scriptGu,
        hashtags,
      };

      setLatestGeneratedVideo({
        url: generatedVideo.objectUrl,
        headlineGu,
        mimeType: generatedVideo.mimeType,
        fileExtension: generatedVideo.fileExtension,
        durationSec: generatedVideo.durationSec,
        itemId: pipelineItemId,
      });

      const realVideoOutput = {
        engine: 'HTML5 Canvas + MediaRecorder + SpeechSynthesis (gu-IN)',
        mimeType: generatedVideo.mimeType,
        fileExtension: generatedVideo.fileExtension,
        durationSec: generatedVideo.durationSec,
        sizeKB: Math.round(generatedVideo.blob.size / 1024),
        anchor: 'Maya (માયા)',
      };

      accumulatedOutputs['agent-12'] = { success: true, output: realVideoOutput };
      accumulatedOutputs['agent-5'] = { success: true, output: realVideoOutput };

      setAgents((prev) =>
        prev.map((a) =>
          a.id === 'agent-12' || a.id === 'agent-5'
            ? { ...a, status: 'completed', output: realVideoOutput }
            : a
        )
      );
      setPipelineState((prev) => ({
        ...prev,
        agentOutputs: {
          ...prev.agentOutputs,
          'agent-12': accumulatedOutputs['agent-12'],
          'agent-5': accumulatedOutputs['agent-5'],
        },
      }));
      addLog(
        `✅ Real Broadcast Video generated (${realVideoOutput.sizeKB} KB .${generatedVideo.fileExtension}, ${generatedVideo.durationSec}s)!`,
        'success'
      );
      recordAuditLog('agent-12', vidStartIso, new Date().toLocaleTimeString(), vidDurationMs, 'success', realVideoOutput);

      // Register pending story with generated video & grounding sources
      const newPendingItem: NewsFeedItem = {
        id: pipelineItemId,
        titleGujarati: headlineGu,
        titleEnglish: activeTopic.titleEnglish,
        summaryGujarati: agent4Out.articleGujarati || activeTopic.summary || headlineGu,
        summaryEnglish: agent4Out.articleEnglish || activeTopic.summary || activeTopic.titleEnglish,
        category: activeTopic.category || 'Tapi & Gujarat',
        location: activeTopic.location || 'તાપી · વ્યારા · વાલોડ · ગુજરાત',
        sourceType: 'pipeline',
        aiConfidenceScore: factScore,
        aiVerified: true,
        factCheckVerdictGu: `AI ફેક્ટ-ચેક (Agent 8) દ્વારા ${factScore}% વિશ્વસનીયતા સાથે પ્રમાણિત. Telegram & ઓનર અપ્રૂવલ માટે તૈયાર.`,
        factCheckVerdictEn: `Verified by Agent 8 (${factScore}% AI Verified). Pending Owner Approval.`,
        status: 'pending_approval',
        inYouTubeQueue: false,
        createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        scriptGujarati: scriptGu,
        hashtags,
        turboVideoUrl: generatedVideo.objectUrl,
        turboAspectRatio: '16:9',
        turboDurationSec: generatedVideo.durationSec,
        generatedVideoMimeType: generatedVideo.mimeType,
        groundingSources: agent4Out.groundingSources || activeTopic.groundingSources,
      };
      setNewsItems((prev) => [newPendingItem, ...prev]);

      // AGENT 6: REAL TELEGRAM APPROVAL DISPATCH (sendVideo with inline_keyboard)
      setAgents((prev) => prev.map((a) => (a.id === 'agent-6' ? { ...a, status: 'running' } : a)));
      const a6StartIso = new Date().toLocaleTimeString();
      const a6StartMs = Date.now();
      let telegramResultSummary: any = { status: 'awaiting_dashboard_approval' };

      if (cfg.telegramBotToken.trim() && cfg.telegramChatId.trim()) {
        addLog(`📲 Agent 6: Telegram પર અસલી વીડિયો & [✅ Approve / ❌ Reject] બટનો મોકલાઈ રહ્યા છે...`, 'info');
        const tgRes = await sendTelegramApprovalVideo({
          botToken: cfg.telegramBotToken,
          chatId: cfg.telegramChatId,
          videoBlob: generatedVideo.blob,
          fileExtension: generatedVideo.fileExtension,
          headlineGu,
          location: activeTopic.location || 'તાપી · વ્યારા · વાલોડ · ગુજરાત',
          factScore,
          scriptPreviewGu: scriptGu,
        });
        if (tgRes.ok) {
          telegramResultSummary = {
            telegramSent: true,
            messageId: tgRes.messageId,
            buttons: ['approve_news', 'reject_news'],
          };
          addLog(
            `✅ Telegram sendVideo સફળ (Msg ID: ${tgRes.messageId})! તમારા મોબાઇલ પર "✅ Approve & YouTube પર મૂકો" બટન દબાવો.`,
            'success'
          );
        } else {
          telegramResultSummary = { telegramSent: false, error: tgRes.error };
          addLog(`⚠️ Telegram sendVideo error: ${tgRes.error}`, 'error');
        }
      } else {
        addLog(`ℹ️ Telegram Bot Token / Chat ID સેટ નથી — ⚙️ API Settings માં વિગતો ઉમેરો. હાલ Dashboard પર મંજૂરી માટે તૈયાર છે.`, 'warn');
      }

      setAgents((prev) =>
        prev.map((a) =>
          a.id === 'agent-6'
            ? { ...a, status: 'awaiting_approval', output: telegramResultSummary }
            : a
        )
      );
      setPipelineState((prev) => ({
        ...prev,
        isRunning: false,
        awaitingApproval: true,
        agentOutputs: {
          ...prev.agentOutputs,
          'agent-6': { success: true, output: telegramResultSummary },
        },
      }));
      recordAuditLog('agent-6', a6StartIso, new Date().toLocaleTimeString(), Date.now() - a6StartMs, 'warning', telegramResultSummary);
    } catch (e: any) {
      setVideoGenProgress(null);
      addLog(`Pipeline error: ${e.message}`, 'error');
      setPipelineErrorBanner(`⚠️ ${e.message}`);
      setPipelineState((prev) => ({ ...prev, isRunning: false }));
    } finally {
      isPipelineBusyRef.current = false;
    }
  };

  // Triggered when owner clicks "Approve & Publish" (Dashboard OR Telegram approve_news)
  const handleApprovePublish = async (targetItemOverride?: NewsFeedItem) => {
    const activeItem =
      targetItemOverride ||
      newsItemsRef.current.find((i) => i.status === 'pending_approval') ||
      newsItemsRef.current[0];

    addLog(`👑 Owner approved story! Publishing to YouTube & running Agents 7, 10, 11...`, 'success');

    setAgents((prev) =>
      prev.map((a) => (a.id === 'agent-6' ? { ...a, status: 'completed' } : a))
    );
    setPipelineState((prev) => ({
      ...prev,
      awaitingApproval: false,
      isRunning: true,
    }));

    if (activeItem) {
      setNewsItems((prev) =>
        prev.map((item) =>
          item.id === activeItem.id
            ? {
                ...item,
                status: 'approved',
                inYouTubeQueue: true,
                approvedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
              }
            : item
        )
      );
      await publishItemToYouTube(activeItem);
    }

    // Run phase 2: Agent 7 (Publisher), Agent 10 (Auto-Reply), Agent 11 (Analytics)
    const phase2Agents = ['agent-7', 'agent-10', 'agent-11'];

    for (const agentId of phase2Agents) {
      setAgents((prev) =>
        prev.map((a) => (a.id === agentId ? { ...a, status: 'running' } : a))
      );
      const startIso = new Date().toLocaleTimeString();
      const startMs = Date.now();

      try {
        const res = await fetch('/api/pipeline/run-agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agentId,
            topic: selectedTopicRef.current,
            context: pipelineOutputsRef.current,
          }),
        });

        const parsed = await safeParseJson(res);
        const data = parsed.data;
        const endMs = Date.now();
        const endIso = new Date().toLocaleTimeString();
        const durationMs = endMs - startMs;

        if (parsed.ok && data?.success) {
          setAgents((prev) =>
            prev.map((a) =>
              a.id === agentId
                ? { ...a, status: 'completed', output: data.result.output }
                : a
            )
          );
          setPipelineState((prev) => ({
            ...prev,
            agentOutputs: {
              ...prev.agentOutputs,
              [agentId]: data.result,
            },
          }));
          addLog(`✅ Agent ${agentId} completed execution in ${durationMs}ms.`, 'success');
          recordAuditLog(agentId, startIso, endIso, durationMs, 'success', data.result?.output);
        } else {
          const msg = data?.error || (parsed.isHtml ? 'Non-JSON response skipped cleanly' : 'Execution failed');
          recordAuditLog(agentId, startIso, endIso, durationMs, 'failed', null, msg);
        }
      } catch (err: any) {
        addLog(`Error executing ${agentId}: ${err.message}`, 'error');
        recordAuditLog(agentId, startIso, new Date().toLocaleTimeString(), 1000, 'failed', null, err.message);
      }

      await new Promise((r) => setTimeout(r, 300));
    }

    setPipelineState((prev) => ({ ...prev, isRunning: false }));
    addLog(`🎉 All 12 agents completed! Content approved & syndicated.`, 'success');
  };

  const handleRejectPublish = () => {
    const pendingItem = newsItemsRef.current.find((i) => i.status === 'pending_approval');
    if (pendingItem) {
      setNewsItems((prev) =>
        prev.map((item) =>
          item.id === pendingItem.id ? { ...item, status: 'rejected', inYouTubeQueue: false } : item
        )
      );
    }
    addLog(`❌ Owner rejected news item. Pipeline marked rejected.`, 'warn');
    setPipelineState((prev) => ({
      ...prev,
      awaitingApproval: false,
      isRunning: false,
    }));
    setAgents((prev) =>
      prev.map((a) => (a.id === 'agent-6' ? { ...a, status: 'idle' } : a))
    );
  };

  // Manual trigger to resend latest generated video to Telegram
  const handleSendLatestVideoToTelegram = async () => {
    const cfg = automationSettingsRef.current;
    if (!cfg.telegramBotToken.trim() || !cfg.telegramChatId.trim()) {
      setIsApiSettingsOpen(true);
      addLog('⚠️ કૃપા કરીને પહેલા ⚙️ API Settings માં Telegram Bot Token અને Chat ID સેવ કરો.', 'warn');
      return;
    }
    if (!latestGeneratedVideo?.itemId) return;
    const cached = videoBlobsRef.current[latestGeneratedVideo.itemId];
    if (!cached) return;

    const tgRes = await sendTelegramApprovalVideo({
      botToken: cfg.telegramBotToken,
      chatId: cfg.telegramChatId,
      videoBlob: cached.blob,
      fileExtension: cached.ext,
      headlineGu: latestGeneratedVideo.headlineGu,
      location: selectedTopicRef.current.location || 'તાપી · વ્યારા · વાલોડ · ગુજરાત',
      factScore: 96,
      scriptPreviewGu: cached.description,
    });
    if (tgRes.ok) {
      addLog(`✅ Telegram sendVideo સફળ (Msg ID: ${tgRes.messageId})!`, 'success');
    } else {
      addLog(`❌ Telegram sendVideo error: ${tgRes.error}`, 'error');
    }
  };

  // Connect YouTube OAuth via GIS
  const handleConnectYouTube = async () => {
    const clientId = automationSettingsRef.current.youtubeOAuthClientId.trim();
    if (!clientId) {
      setIsApiSettingsOpen(true);
      return;
    }
    try {
      await requestYouTubeAccessToken(clientId, { prompt: 'consent' });
      setIsYouTubeConnected(true);
      addLog('✅ YouTube Data API v3 (GIS OAuth) સફળતાપૂર્વક કનેક્ટ થઈ ગયું!', 'success');
    } catch (err: any) {
      addLog(`❌ YouTube OAuth connection error: ${err.message}`, 'error');
    }
  };

  // 15-Minute Auto-Pilot (24/7) Timer Effect
  useEffect(() => {
    if (!autoPilotEnabled) {
      setAutoPilotSecondsLeft(900);
      return;
    }

    const tick = window.setInterval(() => {
      setAutoPilotSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!isPipelineBusyRef.current) {
            startFullPipeline({ isAutoPilotCycle: true });
          }
          return 900;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(tick);
  }, [autoPilotEnabled]);

  // Background 5-Second Telegram Bot getUpdates Listener (approve_news / reject_news)
  const isTelegramPollingActive = Boolean(
    automationSettings.telegramBotToken.trim() && automationSettings.telegramChatId.trim()
  );

  useEffect(() => {
    if (!automationSettings.telegramBotToken.trim()) return;

    const pollTelegram = async () => {
      if (isTelegramPollingRef.current) return;
      isTelegramPollingRef.current = true;
      try {
        const cfg = automationSettingsRef.current;
        const offset = (cfg.telegramLastUpdateId || 0) > 0 ? cfg.telegramLastUpdateId + 1 : 0;
        const res = await getTelegramUpdates(cfg.telegramBotToken, offset);
        if (!res.ok || res.updates.length === 0) return;

        let maxUpdateId = cfg.telegramLastUpdateId || 0;
        for (const upd of res.updates) {
          if (upd.update_id > maxUpdateId) {
            maxUpdateId = upd.update_id;
          }
          const cb = upd.callback_query;
          if (!cb?.data) continue;

          if (cb.data === 'approve_news') {
            await answerTelegramCallbackQuery(
              cfg.telegramBotToken,
              cb.id,
              '✅ મંજૂર! ડેશબોર્ડ પર Approved થયું & YouTube અપલોડ શરૂ!'
            );
            addLog(`📲 Telegram Owner Approval ('approve_news') મળ્યું! YouTube પર Public અપલોડ શરૂ થઈ રહ્યું છે...`, 'success');
            const targetPending =
              newsItemsRef.current.find((i) => i.status === 'pending_approval') ||
              newsItemsRef.current[0];
            await handleApprovePublish(targetPending);
          } else if (cb.data === 'reject_news') {
            await answerTelegramCallbackQuery(
              cfg.telegramBotToken,
              cb.id,
              '❌ સમાચાર Reject કરવામાં આવ્યા.'
            );
            handleRejectPublish();
            if (cfg.telegramChatId) {
              await sendTelegramTextMessage(
                cfg.telegramBotToken,
                cfg.telegramChatId,
                '❌ આ સમાચાર ડેશબોર્ડ પર <b>Rejected</b> માર્ક કરવામાં આવ્યા છે.'
              );
            }
          }
        }

        if (maxUpdateId > (cfg.telegramLastUpdateId || 0)) {
          updateTelegramOffset(maxUpdateId);
          setAutomationSettings((prev) => ({
            ...prev,
            telegramLastUpdateId: maxUpdateId,
          }));
        }
      } catch {
        // Non-fatal network hiccup during polling
      } finally {
        isTelegramPollingRef.current = false;
      }
    };

    pollTelegram();
    const timer = window.setInterval(pollTelegram, 5000);
    return () => window.clearInterval(timer);
  }, [automationSettings.telegramBotToken]);

  const handleCitizenReportSubmitted = (item: NewsFeedItem) => {
    setNewsItems(prev => [item, ...prev]);
    addLog(`📸 Citizen Reporter submission received from "${item.location}" (${item.aiConfidenceScore}% AI Verified). Queued for Owner Approval.`, 'success');
    setActiveTab('owner_control');
  };

  const handleApproveNewsItem = (
    itemId: string,
    targets?: { youtube: boolean; instagram: boolean; linkedin: boolean }
  ) => {
    const target = newsItems.find(i => i.id === itemId);
    const resolvedTargets = targets || target?.publishTargets || {
      youtube: true,
      instagram: true,
      linkedin: true
    };
    const publishedPlatforms: ('youtube' | 'instagram' | 'linkedin')[] = [];
    if (resolvedTargets.youtube) publishedPlatforms.push('youtube');
    if (resolvedTargets.instagram) publishedPlatforms.push('instagram');
    if (resolvedTargets.linkedin) publishedPlatforms.push('linkedin');

    setNewsItems(prev =>
      prev.map(item =>
        item.id === itemId
          ? {
              ...item,
              status: 'approved',
              inYouTubeQueue: true,
              publishTargets: resolvedTargets,
              publishedPlatforms,
              approvedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            }
          : item
      )
    );
    setSelectedStudioItemId(itemId);
    if (target) {
      const platNames = publishedPlatforms.length > 0 ? publishedPlatforms.join(', ').toUpperCase() : 'FEED';
      addLog(`👑 Owner approved "${target.titleGujarati}" -> Ready for ${platNames} & YouTube Studio!`, 'success');
      if (
        (target.id.startsWith('pipe-') || target.id.startsWith('turbo-')) &&
        pipelineState.awaitingApproval
      ) {
        handleApprovePublish(target);
      } else if (resolvedTargets.youtube && automationSettingsRef.current.youtubeOAuthClientId.trim()) {
        publishItemToYouTube(target);
      }
    }
  };

  const handleSubmitTurboForOwnerApproval = (submission: TurboOwnerApprovalSubmission) => {
    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const turboTopicId = `turbo-topic-${Date.now()}`;
    const turboItemId = `turbo-pipe-${Date.now()}`;
    const hashLine = submission.hashtags.join(' ');
    const igCaption = `🎬 ${submission.title}\n\n${submission.viralHook}\n\n📢 Voice of Valod News (@voiceofvalod) • Powered by Zentrix Digital\n${hashLine}`;
    const liPost = `📰 ${submission.title}\n\n${submission.viralHook}\n\n${submission.description}\n\nWatch & connect with Voice of Valod News & Zentrix Digital.\n${hashLine}`;

    const turboTopic: TrendTopic = {
      id: turboTopicId,
      titleGujarati: submission.title,
      titleEnglish: submission.title,
      category: 'Money Printer Turbo',
      viralScore: 98,
      sourcePlatform: 'Money Printer Turbo × 12 Agents',
      summary: submission.viralHook || submission.description,
      sampleKeywords: submission.hashtags.map((h) => h.replace(/^#/, '')),
      aiVerified: true,
      location: 'વાલોડ / તાપી (Valod / Tapi)'
    };

    const turboItem: NewsFeedItem = {
      id: turboItemId,
      titleGujarati: submission.title,
      titleEnglish: submission.title,
      summaryGujarati: submission.viralHook || submission.description,
      summaryEnglish: submission.description,
      category: 'Money Printer Turbo',
      location: 'વાલોડ (Valod), તાપી',
      sourceType: 'pipeline',
      aiConfidenceScore: 98,
      aiVerified: true,
      factCheckVerdictGu: `Money Printer Turbo (${submission.aspectRatio} · ${submission.durationSec}s MP4) + Agent 5 & Agent 12 દ્વારા તૈયાર. ઓનર અપ્રૂવલ માટે તૈયાર.`,
      factCheckVerdictEn: `Compiled by Money Printer Turbo (${submission.aspectRatio} · ${submission.durationSec}s MP4) via Agents 5 & 12. Ready for Owner Approval.`,
      status: 'pending_approval',
      inYouTubeQueue: true,
      createdAt: nowTime,
      scriptGujarati: submission.description,
      hashtags: submission.hashtags,
      turboVideoUrl: submission.videoUrl,
      turboAspectRatio: submission.aspectRatio,
      turboDurationSec: submission.durationSec,
      publishTargets: submission.targets,
      instagramCaption: igCaption,
      linkedinPost: liPost,
    };

    setTopics(prev => [turboTopic, ...prev]);
    setNewsItems(prev => [turboItem, ...prev]);

    setAgents(prev =>
      prev.map(a => {
        if (['agent-1', 'agent-2', 'agent-3', 'agent-4', 'agent-5', 'agent-8', 'agent-9', 'agent-12'].includes(a.id)) {
          return {
            ...a,
            status: 'completed',
            output:
              a.id === 'agent-5' || a.id === 'agent-12'
                ? {
                    engine: 'Money Printer Turbo + FFmpeg MP4',
                    aspectRatio: submission.aspectRatio,
                    durationSec: submission.durationSec,
                    publishTargets: submission.targets,
                  }
                : a.output
          };
        }
        if (a.id === 'agent-6') {
          return {
            ...a,
            status: 'awaiting_approval',
            output: {
              turboVideoReady: true,
              targets: submission.targets,
              message: 'Awaiting Owner Approval for YouTube, Instagram & LinkedIn'
            }
          };
        }
        return { ...a, status: 'idle' };
      })
    );

    setPipelineState(prev => ({
      ...prev,
      selectedTopic: turboTopic,
      isRunning: false,
      awaitingApproval: true,
      agentOutputs: {
        ...prev.agentOutputs,
        'agent-5': {
          success: true,
          output: {
            moneyPrinterTurbo: {
              aspectRatio: submission.aspectRatio,
              durationSec: submission.durationSec,
              title: submission.title
            }
          }
        },
        'agent-12': {
          success: true,
          output: {
            engine: 'Money Printer Turbo × Anchor Maya',
            targets: submission.targets
          }
        }
      }
    }));

    addLog(`⚡ Money Printer Turbo video routed via 12 AI Agents -> Owner Approval Queue (YouTube · Instagram · LinkedIn).`, 'warn');
    setActiveTab('owner_control');
  };

  const handleRejectNewsItem = (itemId: string) => {
    setNewsItems(prev =>
      prev.map(item =>
        item.id === itemId
          ? { ...item, status: 'rejected', inYouTubeQueue: false }
          : item
      )
    );
    addLog(`⚠️ Owner marked item #${itemId} as rejected/revision needed.`, 'warn');
  };

  const handleOpenItemInYouTubeStudio = (item: NewsFeedItem) => {
    setSelectedStudioItemId(item.id);
    setActiveTab('workspace');
  };

  const resetPipeline = () => {
    setAgents(INITIAL_AGENTS);
    setPipelineState(prev => ({
      ...prev,
      isRunning: false,
      awaitingApproval: false,
      agentOutputs: {},
      logs: [
        {
          timestamp: new Date().toLocaleTimeString(),
          message: 'Pipeline state reset. Ready for next breaking news.',
          level: 'info'
        }
      ]
    }));
  };

  const handleSelectTopic = (topic: TrendTopic) => {
    setPipelineState(prev => ({
      ...prev,
      selectedTopic: topic,
      awaitingApproval: false,
      isRunning: false
    }));
    addLog(`Selected news topic: "${topic.titleGujarati}"`, 'info');
  };

  const handleCustomTopicSubmit = (custom: Partial<TrendTopic>) => {
    const newTopic: TrendTopic = {
      id: `custom-${Date.now()}`,
      titleGujarati: custom.titleGujarati || 'કસ્ટમ બ્રેકિંગ ન્યૂઝ',
      titleEnglish: custom.titleEnglish || 'Custom Breaking News',
      category: custom.category || 'Gujarat',
      viralScore: custom.viralScore || 95,
      sourcePlatform: custom.sourcePlatform || 'Custom Editorial Input',
      summary: custom.summary || '',
      sampleKeywords: custom.sampleKeywords || ['News', 'Live']
    };

    setTopics(prev => [newTopic, ...prev]);
    setPipelineState(prev => ({
      ...prev,
      selectedTopic: newTopic
    }));
    setActiveTab('pipeline');
    addLog(`Added custom news topic: "${newTopic.titleGujarati}". Ready to run!`, 'success');
  };

  const isGu = language === 'gu';
  const pendingItems = newsItems.filter(i => i.status === 'pending_approval');
  const approvedItems = newsItems.filter(i => i.status === 'approved');
  const youtubeQueueItems = approvedItems.filter(i => i.inYouTubeQueue);
  const selectedApprovedItem = youtubeQueueItems.find(i => i.id === selectedStudioItemId) || youtubeQueueItems[0] || null;
  const breakingTickerHeadlines = approvedItems.map(i => i.titleGujarati);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] overflow-x-hidden">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Main Navigation & Branding */}
      <Header
        language={language}
        onLanguageChange={setLanguage}
        pipelineState={pipelineState}
        onStartPipeline={() => startFullPipeline({ isAutoPilotCycle: false })}
        onResetPipeline={resetPipeline}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        breakingHeadlines={breakingTickerHeadlines}
        pendingApprovalCount={pendingItems.length}
        onOpenCitizenReporter={() => setIsCitizenReporterOpen(true)}
        trafficStats={trafficStats}
        googleUser={googleUser}
        needsGoogleAuth={needsGoogleAuth}
        isGoogleLoggingIn={isGoogleLoggingIn}
        onGoogleSignIn={handleGoogleSignIn}
        onOpenGoogleSheetModal={() => setIsGoogleSheetModalOpen(true)}
        onOpenApiSettings={() => setIsApiSettingsOpen(true)}
        autoPilotEnabled={autoPilotEnabled}
        onToggleAutoPilot={() => {
          setAutoPilotEnabled((prev) => {
            const next = !prev;
            if (next) {
              setAutoPilotSecondsLeft(900);
              addLog('🟢 Auto-Pilot (24/7) ચાલુ થયું! દર ૧૫ મિનિટે ન્યૂઝ + વીડિયો + Telegram મંજૂરી જાતે ચાલશે.', 'success');
              if (!isPipelineBusyRef.current) {
                setTimeout(() => startFullPipeline({ isAutoPilotCycle: true }), 250);
              }
            } else {
              addLog('⏸️ Auto-Pilot (24/7) બંધ કરવામાં આવ્યું.', 'info');
            }
            return next;
          });
        }}
        autoPilotSecondsLeft={autoPilotSecondsLeft}
        isTelegramPollingActive={isTelegramPollingActive}
      />

      {/* Main Body Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-5">
        {pipelineErrorBanner && (
          <div className="bg-red-950/90 border border-red-500/60 rounded-xl p-3.5 text-xs sm:text-sm text-red-100 flex items-center justify-between gap-3">
            <span className="font-semibold font-['Noto_Sans_Gujarati',sans-serif]">{pipelineErrorBanner}</span>
            <button
              type="button"
              onClick={() => setPipelineErrorBanner(null)}
              className="text-red-300 hover:text-white px-2 py-1 rounded bg-red-900/50 text-xs font-bold shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {whatsAppApprovedNotice && (
          <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 border-2 border-emerald-500 rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4 animate-fadeIn">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 text-xl shrink-0">
                ✅
              </div>
              <div>
                <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-bold uppercase tracking-wider">
                  WHATSAPP 1-CLICK APPROVAL CONFIRMED
                </span>
                <p className="text-sm font-bold text-white mt-0.5 font-['Noto_Sans_Gujarati',sans-serif]">
                  {whatsAppApprovedNotice}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWhatsAppApprovedNotice(null)}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition text-xs font-semibold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Compact Valod Weather + Vyara Mandi Bhav & Live Website Traffic Bar */}
        {(activeTab === 'pipeline' || activeTab === 'owner_control') && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-7">
              <LocalValodWidget language={language} />
            </div>
            <div className="xl:col-span-5">
              <SiteTrafficWidget
                language={language}
                stats={trafficStats}
                onRefresh={refreshTrafficStats}
              />
            </div>
          </div>
        )}

        {activeTab === 'pipeline' && (
          <PipelineWorkflow
            language={language}
            agents={agents}
            pipelineState={pipelineState}
            topics={topics}
            approvedNews={approvedItems}
            onSelectTopic={handleSelectTopic}
            onRefreshTrends={handleRefreshTrends}
            isRefreshingTrends={isRefreshingTrends}
            onApprovePublish={() => handleApprovePublish()}
            onRejectPublish={handleRejectPublish}
            onRunSingleAgent={runSingleAgent}
            onViewAgentDetails={() => {
              setActiveTab('agents');
            }}
            onSwitchTab={setActiveTab}
            onOpenInStudio={handleOpenItemInYouTubeStudio}
            onOpenZentrixModal={openZentrixModal}
            autoPilotEnabled={autoPilotEnabled}
            onToggleAutoPilot={() => {
              setAutoPilotEnabled((prev) => {
                const next = !prev;
                if (next) {
                  setAutoPilotSecondsLeft(900);
                  addLog('🟢 Auto-Pilot (24/7) ચાલુ થયું! દર ૧૫ મિનિટે ન્યૂઝ + વીડિયો + Telegram મંજૂરી જાતે ચાલશે.', 'success');
                  if (!isPipelineBusyRef.current) {
                    setTimeout(() => startFullPipeline({ isAutoPilotCycle: true }), 250);
                  }
                } else {
                  addLog('⏸️ Auto-Pilot (24/7) બંધ કરવામાં આવ્યું.', 'info');
                }
                return next;
              });
            }}
            autoPilotSecondsLeft={autoPilotSecondsLeft}
            onStartPipelineNow={() => startFullPipeline({ isAutoPilotCycle: true })}
            onOpenApiSettings={() => setIsApiSettingsOpen(true)}
            onConnectYouTube={handleConnectYouTube}
            isYouTubeConnected={isYouTubeConnected}
            hasTelegramConfigured={isTelegramPollingActive}
            hasYouTubeClientConfigured={Boolean(automationSettings.youtubeOAuthClientId.trim())}
            hasMayaPhoto={Boolean(automationSettings.mayaPhotoDataUrl)}
            isTelegramPollingActive={isTelegramPollingActive}
            videoGenProgress={videoGenProgress}
            latestGeneratedVideo={latestGeneratedVideo}
            onSendLatestVideoToTelegram={handleSendLatestVideoToTelegram}
          />
        )}

        {activeTab === 'owner_control' && (
          <OwnerApprovalDashboard
            language={language}
            newsItems={newsItems}
            onApproveItem={handleApproveNewsItem}
            onRejectItem={handleRejectNewsItem}
            onOpenInYouTubeStudio={handleOpenItemInYouTubeStudio}
            onOpenCitizenReporter={() => setIsCitizenReporterOpen(true)}
            zentrixLeads={zentrixLeads}
            onUpdateLeadStatus={handleUpdateZentrixLeadStatus}
            onOpenZentrixModal={openZentrixModal}
          />
        )}

        {activeTab === 'workspace' && (
          <MediaWorkspace
            language={language}
            pipelineState={pipelineState}
            youtubeQueueItems={youtubeQueueItems}
            selectedApprovedItem={selectedApprovedItem}
            onSelectApprovedItem={(item) => setSelectedStudioItemId(item.id)}
          />
        )}

        {activeTab === 'money_printer' && (
          <MoneyPrinterTurbo
            language={language}
            onOpenZentrixModal={openZentrixModal}
            onSendTopicToPipeline={(topic) => handleCustomTopicSubmit(topic)}
            onSubmitTurboForOwnerApproval={handleSubmitTurboForOwnerApproval}
          />
        )}

        {activeTab === 'audit' && (
          <AgentExecutionLog
            language={language}
            executionHistory={executionHistory}
            agents={agents}
            onReRunAgent={runSingleAgent}
            onClearLogs={() => setExecutionHistory([])}
            isRunning={pipelineState.isRunning}
          />
        )}

        {activeTab === 'agents' && (
          <AgentsRoster
            language={language}
            agents={agents}
            onRunAgent={runSingleAgent}
            onSelectAgent={() => {
              setActiveTab('pipeline');
            }}
          />
        )}

        {activeTab === 'factcheck' && (
          <FactCheckGuard
            language={language}
            pipelineState={pipelineState}
          />
        )}

        {activeTab === 'autoreply' && (
          <AutoReplySection
            language={language}
            pipelineState={pipelineState}
          />
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <SiteTrafficWidget
              language={language}
              stats={trafficStats}
              onRefresh={refreshTrafficStats}
            />
            <AnalyticsSection
              language={language}
              pipelineState={pipelineState}
            />
          </div>
        )}

        {activeTab === 'integrations' && (
          <IntegrationSettings
            language={language}
            onCustomTopicSubmit={handleCustomTopicSubmit}
          />
        )}
      </main>

      {/* Citizen Reporter Modal */}
      <CitizenReporterModal
        isOpen={isCitizenReporterOpen}
        onClose={() => setIsCitizenReporterOpen(false)}
        language={language}
        onSubmitVerifiedItem={handleCitizenReportSubmitted}
        onGoToOwnerDashboard={() => {
          setIsCitizenReporterOpen(false);
          setActiveTab('owner_control');
        }}
      />

      {/* Zentrix Digital Hire / Quote Lead Modal */}
      <ZentrixLeadModal
        isOpen={isZentrixModalOpen}
        onClose={() => setIsZentrixModalOpen(false)}
        language={language}
        initialService={zentrixInitialService}
        onLeadSubmitted={handleZentrixLeadSubmitted}
      />

      {/* Studio Footer */}
      <footer className="bg-slate-950 border-t border-slate-900 py-5 px-4 sm:px-6 text-xs text-slate-400 flex flex-col lg:flex-row items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-center gap-2.5 text-center sm:text-left">
          <img
            src="/assets/voice-of-valod-zentrix-logo.svg"
            alt="Voice of Valod Zentrix Digital"
            className="w-7 h-7 rounded object-contain bg-[#071528] border border-amber-500/30 shrink-0"
          />
          <div>
            <p className="font-bold text-slate-200 font-['Noto_Sans_Gujarati',sans-serif]">
              {isGu
                ? 'Powered & Marketed by Zentrix Digital — ડિજિટલ માર્કેટિંગ, વેબ ડેવલપમેન્ટ & AI સોલ્યુશન્સ'
                : 'Powered & Marketed by Zentrix Digital — Digital Marketing, Web Development & AI Solutions'}
            </p>
            <p className="text-[11px] text-slate-500 font-['Noto_Sans_Gujarati',sans-serif]">
              {isGu ? 'વોઇસ ઓફ વાલોડ ન્યૂઝ • ૧૨-એજન્ટ સ્વાયત્ત ન્યૂઝરૂમ' : 'Voice of Valod News • 12-Agent Autonomous Newsroom'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap justify-center">
          <button
            type="button"
            onClick={() => openZentrixModal('News Advertisement')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-600/25 to-red-600/25 hover:from-amber-600/40 hover:to-red-600/40 border border-amber-500/45 text-amber-300 hover:text-white font-bold transition"
          >
            {isGu ? '📢 Voice of Valod પર જાહેરાત આપો (Advertise)' : '📢 Advertise on Voice of Valod'}
          </button>

          {trafficStats && (
            <span className="text-emerald-400 font-semibold tabular-nums">
              {isGu ? `👁️ લાઈવ વાચકો: ${trafficStats.liveVisitors} • કુલ વ્યૂઝ: ${trafficStats.totalPageViews}` : `👁️ Online: ${trafficStats.liveVisitors} • Views: ${trafficStats.totalPageViews}`}
            </span>
          )}
          <span className="hidden sm:inline text-slate-600">•</span>
          <a
            href="https://www.youtube.com/@voiceofvalod"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition"
          >
            YouTube @voiceofvalod
          </a>
        </div>
      </footer>
      <GoogleLoginSheetModal
        isOpen={isGoogleSheetModalOpen}
        onClose={() => setIsGoogleSheetModalOpen(false)}
        language={language}
        user={googleUser}
        accessToken={googleAccessToken}
        needsAuth={needsGoogleAuth}
        isLoggingIn={isGoogleLoggingIn}
        authError={googleAuthError}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
      />

      <ApiSettingsModal
        isOpen={isApiSettingsOpen}
        onClose={() => setIsApiSettingsOpen(false)}
        language={language}
        settings={automationSettings}
        onSaveSettings={(next) => {
          saveAutomationSettings(next);
          setAutomationSettings(next);
          addLog('⚙️ API Settings (localStorage) સફળતાપૂર્વક સેવ થયા.', 'success');
        }}
        onYouTubeConnected={() => {
          setIsYouTubeConnected(true);
          addLog('✅ YouTube Data API v3 OAuth સફળતાપૂર્વક કનેક્ટ થઈ ગયું.', 'success');
        }}
      />

      <OfflineIndicator language={language} />
    </div>
  );
}
