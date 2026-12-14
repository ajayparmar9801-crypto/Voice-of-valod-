import React, { useEffect, useState } from 'react';
import {
  CloudSun,
  Droplets,
  Wind,
  Sprout,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
  MapPin,
  Umbrella,
  Sun,
  LocateFixed,
  ExternalLink
} from 'lucide-react';
import { ApmcYardId, Language, ValodCropPrice, ValodLocalInfo } from '../types';
import { safeParseJson } from '../services/safeJson';

interface LocalValodWidgetProps {
  language: Language;
}

type WeatherStationId = 'valod' | 'vyara' | 'songadh' | 'bardoli' | 'surat' | 'gps';

const STATION_OPTIONS: { id: Exclude<WeatherStationId, 'gps'>; labelGu: string; labelEn: string }[] = [
  { id: 'valod', labelGu: 'વાલોડ', labelEn: 'Valod' },
  { id: 'vyara', labelGu: 'વ્યારા', labelEn: 'Vyara' },
  { id: 'songadh', labelGu: 'સોનગઢ', labelEn: 'Songadh' },
  { id: 'bardoli', labelGu: 'બારડોલી', labelEn: 'Bardoli' },
  { id: 'surat', labelGu: 'સુરત', labelEn: 'Surat' }
];

const APMC_YARD_TABS: { id: ApmcYardId; labelGu: string; labelEn: string }[] = [
  { id: 'vyara', labelGu: 'વ્યારા APMC', labelEn: 'Vyara' },
  { id: 'buhari', labelGu: 'બુહારી (વાલોડ)', labelEn: 'Buhari' },
  { id: 'surat', labelGu: 'સુરત APMC', labelEn: 'Surat' }
];

const DEFAULT_LOCAL_INFO: ValodLocalInfo = {
  stationId: 'valod',
  locationGu: 'વાલોડ, જિ. તાપી',
  locationEn: 'Valod, Tapi Dist.',
  updatedAt: 'લોડ થાય છે...',
  weatherSource: 'open_meteo',
  weatherSourceLabel: 'Live Meteorological Feed',
  weather: {
    tempC: 30,
    feelsLikeC: 31,
    conditionGu: 'લાઈવ હવામાન લોડ થાય છે...',
    conditionEn: 'Fetching live weather...',
    humidity: 43,
    windKmh: 6,
    rainChance: 0
  },
  forecastDays: [],
  mandiNameGu: 'વ્યારા · બુહારી · સુરત APMC માર્કેટ યાર્ડ',
  mandiNameEn: 'Vyara · Buhari · Surat APMC Mandi',
  crops: [
    {
      id: 'vyara-paddy',
      commodityKey: 'paddy',
      nameGu: 'ડાંગર (ગુજરાત-૧૭ / જયા)',
      nameEn: 'Paddy (Gujarat-17 / Jaya)',
      varietyGu: 'નવી આવક · ક્વોલિટી A',
      minPrice: 445,
      maxPrice: 540,
      modalPrice: 498,
      changeInr: 18,
      changePct: 3.7,
      arrivalQuintals: 1420,
      unitGu: '૨૦ કિલો',
      unitEn: '20 Kg',
      trend: 'up',
      history7d: [462, 468, 475, 472, 480, 489, 498]
    },
    {
      id: 'vyara-sesame',
      commodityKey: 'sesame',
      nameGu: 'તલ (સફેદ / કાળા)',
      nameEn: 'Sesame (White / Black Til)',
      varietyGu: 'સફેદ તલ · નિકાસ ગ્રેડ',
      minPrice: 2380,
      maxPrice: 2790,
      modalPrice: 2610,
      changeInr: 45,
      changePct: 1.8,
      arrivalQuintals: 310,
      unitGu: '૨૦ કિલો',
      unitEn: '20 Kg',
      trend: 'up',
      history7d: [2510, 2525, 2540, 2565, 2555, 2580, 2610]
    },
    {
      id: 'vyara-ladysfinger',
      commodityKey: 'ladysfinger',
      nameGu: 'ભીંડા (લીલા તાજા)',
      nameEn: "Lady's Finger (Okra / Bhinda)",
      varietyGu: 'ગ્રીન ટેન્ડર · દૈનિક હરાજી',
      minPrice: 560,
      maxPrice: 920,
      modalPrice: 740,
      changeInr: -20,
      changePct: -2.6,
      arrivalQuintals: 185,
      unitGu: '૨૦ કિલો',
      unitEn: '20 Kg',
      trend: 'down',
      history7d: [790, 780, 775, 765, 760, 755, 740]
    }
  ]
};

const MiniTrendSparkline: React.FC<{ points?: number[]; trend: 'up' | 'down' | 'stable' }> = ({
  points = [],
  trend
}) => {
  if (!points || points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);
  const w = 68;
  const h = 22;
  const coords = points
    .map((val, idx) => {
      const x = (idx / (points.length - 1)) * (w - 4) + 2;
      const y = h - 3 - ((val - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const strokeColor = trend === 'down' ? '#fb7185' : trend === 'up' ? '#34d399' : '#94a3b8';

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
};

export const LocalValodWidget: React.FC<LocalValodWidgetProps> = ({ language }) => {
  const isGu = language === 'gu';
  const [info, setInfo] = useState<ValodLocalInfo>(DEFAULT_LOCAL_INFO);
  const [station, setStation] = useState<WeatherStationId>('valod');
  const [selectedYard, setSelectedYard] = useState<ApmcYardId>('vyara');
  const [unitMode, setUnitMode] = useState<'20kg' | '100kg'>('20kg');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingApmc, setLoadingApmc] = useState(false);
  const [apmcNotice, setApmcNotice] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const fetchLocalInfo = async (
    targetStation: WeatherStationId = station,
    coords: { lat: number; lng: number } | null = gpsCoords,
    forceRefresh: boolean = false
  ) => {
    setLoading(true);
    setGpsError(null);
    try {
      const params = new URLSearchParams();
      params.set('station', targetStation);
      if (targetStation === 'gps' && coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
      }
      if (forceRefresh) {
        params.set('force', '1');
      }
      const res = await fetch(`/api/local/valod-info?${params.toString()}`);
      if (res.status === 429) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      const parsed = await safeParseJson(res);
      const json = parsed.data;
      if (json?.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (json?.success && json.data) {
        setInfo(json.data);
      }
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
    }
  };

  const fetchLiveApmcTrends = async () => {
    setLoadingApmc(true);
    setApmcNotice(null);
    try {
      const res = await fetch('/api/apmc/live-trends?liveSearch=1');
      const parsed = await safeParseJson(res);
      const json = parsed.data;
      if (json?.success && json.apmcYards) {
        setInfo((prev) => ({
          ...prev,
          apmcYards: json.apmcYards,
          apmcSource: json.apmcSource,
          apmcSourceLabel: json.apmcSourceLabel,
          apmcSources: json.apmcSources || [],
          crops: json.apmcYards[selectedYard]?.crops || prev.crops
        }));
      }
      if (json?.noticeGu) {
        setApmcNotice(json.noticeGu);
      }
    } catch {
      setApmcNotice(isGu ? 'APMC અપડેટ લોડ કરવામાં ક્ષતિ આવી.' : 'Could not refresh APMC live trends.');
    } finally {
      setLoadingApmc(false);
    }
  };

  useEffect(() => {
    fetchLocalInfo('valod', null, false);
  }, []);

  const handleSelectStation = (id: Exclude<WeatherStationId, 'gps'>) => {
    setStation(id);
    fetchLocalInfo(id, null, false);
  };

  const handleUseMyLocation = () => {
    if (!('geolocation' in navigator)) {
      setGpsError(isGu ? 'આ બ્રાઉઝરમાં GPS ઉપલબ્ધ નથી' : 'GPS unavailable in browser');
      return;
    }
    setLoading(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4))
        };
        setGpsCoords(coords);
        setStation('gps');
        fetchLocalInfo('gps', coords, true);
      },
      () => {
        setLoading(false);
        setGpsError(isGu ? 'લોકેશન પરવાનગી મળી નથી' : 'Location permission denied');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const activeYardData = info.apmcYards?.[selectedYard];
  const displayedCrops: ValodCropPrice[] = activeYardData?.crops || info.crops;
  const priceMult = unitMode === '100kg' ? 5 : 1;
  const unitLabel = unitMode === '100kg' ? (isGu ? '૧ ક્વિન્ટલ (100 Kg)' : '100 Kg (Quintal)') : (isGu ? '૨૦ કિલો (મણ)' : '20 Kg');

  return (
    <section
      aria-label="Valod Weather and Vyara Buhari Surat APMC Live Trends"
      className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-lg"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Accurate Live Local Weather Block */}
        <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800/90 rounded-xl p-3.5 flex flex-col justify-between gap-3">
          {/* Header + Controls */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {info.weather.iconUrl ? (
                <img
                  src={info.weather.iconUrl}
                  alt={info.weather.conditionEn}
                  className="w-7 h-7 shrink-0"
                />
              ) : (
                <CloudSun className="w-5 h-5 text-amber-400 shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-white truncate font-['Noto_Sans_Gujarati',sans-serif]">
                  {isGu ? 'લાઈવ ચોક્કસ હવામાન' : 'Live Accurate Weather'}
                </h3>
                <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-red-400 shrink-0" />
                  <span className="truncate">{isGu ? info.locationGu : info.locationEn}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={loading}
                className={`p-2 rounded-lg border transition ${
                  station === 'gps'
                    ? 'bg-red-600/20 border-red-500/50 text-red-300'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border-slate-800'
                }`}
                title={isGu ? 'મારું GPS લોકેશન વાપરો' : 'Use My GPS Location'}
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fetchLocalInfo(station, gpsCoords, true)}
                disabled={loading}
                className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition"
                title={isGu ? 'લાઈવ હવામાન તાજું કરો' : 'Refresh Live Weather'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Interactive Station Switcher */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {STATION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectStation(opt.id)}
                className={`px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition ${
                  station === opt.id
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                }`}
              >
                {isGu ? opt.labelGu : opt.labelEn}
              </button>
            ))}
          </div>

          {gpsError && (
            <p className="text-[11px] text-amber-400">{gpsError}</p>
          )}

          {/* Primary Temperature + Real Metrics */}
          <div className="flex items-end justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-white tabular-nums tracking-tight">
                  {info.weather.tempC}°C
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {isGu ? `અનુભવ ${info.weather.feelsLikeC}°` : `Feels ${info.weather.feelsLikeC}°`}
                </span>
              </div>
              <p className="text-xs text-amber-300 font-medium mt-0.5 font-['Noto_Sans_Gujarati',sans-serif]">
                {isGu ? info.weather.conditionGu : info.weather.conditionEn}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-300 tabular-nums text-right">
              <span className="flex items-center justify-end gap-1" title={isGu ? 'ભેજ' : 'Humidity'}>
                <Droplets className="w-3 h-3 text-sky-400" />
                {info.weather.humidity}%
              </span>
              <span className="flex items-center justify-end gap-1" title={isGu ? 'પવન' : 'Wind'}>
                <Wind className="w-3 h-3 text-teal-400" />
                {info.weather.windKmh} km/h{info.weather.windDirection ? ` ${info.weather.windDirection}` : ''}
              </span>
              <span className="flex items-center justify-end gap-1" title={isGu ? 'વરસાદની શક્યતા' : 'Rain Probability'}>
                <Umbrella className="w-3 h-3 text-indigo-400" />
                {info.weather.rainChance}%
              </span>
              {typeof info.weather.uvIndex === 'number' && (
                <span className="flex items-center justify-end gap-1" title="UV Index">
                  <Sun className="w-3 h-3 text-amber-400" />
                  UV {info.weather.uvIndex}
                </span>
              )}
            </div>
          </div>

          {/* Compact 3-Day Live Forecast Strip */}
          {info.forecastDays && info.forecastDays.length > 0 && (
            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800/80 text-[11px]">
              {info.forecastDays.map((day) => (
                <div key={day.dateIso} className="bg-slate-900/70 rounded-lg px-2 py-1.5">
                  <div className="flex items-center justify-between text-slate-400 font-semibold">
                    <span>{isGu ? day.dayLabelGu : day.dayLabelEn}</span>
                    {day.rainChance > 0 && (
                      <span className="text-sky-400 tabular-nums">{day.rainChance}%</span>
                    )}
                  </div>
                  <div className="text-slate-100 font-bold tabular-nums font-mono mt-0.5">
                    {Math.round(day.maxC)}° / <span className="text-slate-400 font-normal">{Math.round(day.minC)}°</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Observation Timestamp & Live Feed Attribution */}
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 pt-0.5">
            <span>{info.weatherSourceLabel || 'Live Weather'}</span>
            <span className="tabular-nums font-mono">
              {isGu ? `અપડેટ: ${info.updatedAt} IST` : `Obs: ${info.updatedAt} IST`}
            </span>
          </div>
        </div>

        {/* APMC Vyara · Buhari · Surat Live Trends (Paddy, Sesame, Lady's Finger) */}
        <div className="lg:col-span-7 bg-slate-950/80 border border-slate-800/90 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sprout className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-white truncate font-['Noto_Sans_Gujarati',sans-serif]">
                  {isGu
                    ? 'APMC લાઈવ ટ્રેન્ડ: ડાંગર · તલ · ભીંડા'
                    : "APMC Live Trends: Paddy · Sesame · Lady's Finger"}
                </h3>
                <p className="text-[10px] text-slate-400 truncate">
                  {activeYardData
                    ? isGu
                      ? `${activeYardData.nameGu} · ${activeYardData.districtGu}`
                      : `${activeYardData.nameEn} · ${activeYardData.districtEn}`
                    : isGu
                    ? 'વ્યારા · બુહારી · સુરત'
                    : 'Vyara · Buhari · Surat'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* 20 Kg vs Quintal Unit Switcher */}
              <div className="flex items-center bg-slate-900 border border-slate-800 rounded-md p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setUnitMode('20kg')}
                  className={`px-2 py-0.5 rounded font-semibold transition ${
                    unitMode === '20kg' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isGu ? '૨૦ કિલો' : '20 Kg'}
                </button>
                <button
                  type="button"
                  onClick={() => setUnitMode('100kg')}
                  className={`px-2 py-0.5 rounded font-semibold transition ${
                    unitMode === '100kg' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isGu ? 'ક્વિન્ટલ' : '100 Kg'}
                </button>
              </div>

              <button
                type="button"
                onClick={fetchLiveApmcTrends}
                disabled={loadingApmc}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-400 hover:text-emerald-300 border border-slate-800 transition disabled:opacity-50"
                title={isGu ? 'લાઈવ APMC ટ્રેન્ડ તાજા કરો (Google Search)' : 'Refresh Live APMC Trends'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingApmc ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Interactive Yard Switcher: Vyara | Buhari | Surat */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {APMC_YARD_TABS.map((yard) => (
              <button
                key={yard.id}
                type="button"
                onClick={() => setSelectedYard(yard.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap transition ${
                  selectedYard === yard.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {isGu ? yard.labelGu : yard.labelEn}
              </button>
            ))}
          </div>

          {/* 3 Crops Grid: Paddy, Sesame, Lady's Finger */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 items-stretch">
            {displayedCrops.map((crop) => {
              const minP = Math.round(crop.minPrice * priceMult);
              const maxP = Math.round(crop.maxPrice * priceMult);
              const modP = Math.round(crop.modalPrice * priceMult);
              const delta = crop.changeInr !== undefined ? Math.round(crop.changeInr * priceMult) : null;
              const isDown = crop.trend === 'down';
              const isUp = crop.trend === 'up';

              return (
                <div
                  key={crop.id}
                  className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-100 font-['Noto_Sans_Gujarati',sans-serif] leading-snug block truncate">
                        {isGu ? crop.nameGu : crop.nameEn}
                      </span>
                      <span className="text-[10px] text-slate-400 block truncate">
                        {isGu ? crop.varietyGu : crop.varietyEn || crop.varietyGu}
                      </span>
                    </div>
                    {isUp ? (
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : isDown ? (
                      <TrendingDown className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    ) : (
                      <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="font-mono tabular-nums">
                      <span className="text-sm font-extrabold text-emerald-400 block">
                        ₹{minP}–{maxP}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {isGu ? `સરેરાશ ₹${modP}` : `Modal ₹${modP}`} · /{unitLabel}
                      </span>
                    </div>
                    <MiniTrendSparkline points={crop.history7d} trend={crop.trend} />
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono tabular-nums border-t border-slate-800/80 pt-1">
                    <span className={isDown ? 'text-rose-400 font-semibold' : isUp ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                      {delta !== null ? `${delta >= 0 ? '+' : ''}₹${delta}` : ''}
                      {typeof crop.changePct === 'number' ? ` (${crop.changePct >= 0 ? '+' : ''}${crop.changePct}%)` : ''}
                    </span>
                    {typeof crop.arrivalQuintals === 'number' && (
                      <span className="text-slate-500">
                        {isGu ? `આવક ${crop.arrivalQuintals}q` : `${crop.arrivalQuintals} Qtl`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Grounding Attribution & Notice */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 pt-0.5">
            <span className="truncate">
              {apmcNotice || info.apmcSourceLabel || (isGu ? 'વ્યારા · બુહારી · સુરત APMC' : 'Vyara · Buhari · Surat APMC')}
            </span>
            <div className="flex items-center gap-2">
              {info.apmcSources && info.apmcSources.length > 0 && (
                <a
                  href={info.apmcSources[0].url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-400 hover:underline flex items-center gap-0.5"
                >
                  <span>Source</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
              <span className="tabular-nums font-mono">
                {isGu ? `અપડેટ: ${activeYardData?.updatedAt || info.updatedAt}` : `Updated: ${activeYardData?.updatedAt || info.updatedAt}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

