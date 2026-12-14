import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  X,
  FileSpreadsheet,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Table2,
} from 'lucide-react';
import { Language } from '../types';
import {
  appendLoginRowToSheet,
  createLoginSpreadsheet,
  fetchSpreadsheetMetadata,
  LoginRecordPayload,
  parseSpreadsheetId,
  readSheetRows,
  SpreadsheetMetadata,
} from '../services/googleSheetsAuth';

const SAVED_SHEET_ID_KEY = 'vov_google_login_sheet_id';

interface GoogleLoginSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  user: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const GoogleSignInMaterialButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
  compact?: boolean;
}> = ({ onClick, disabled = false, label = 'Sign in with Google', compact = false }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`gsi-material-button inline-flex items-center justify-center gap-2.5 rounded-[4px] border border-[#747775] bg-white hover:bg-[#f8f9fa] active:bg-[#e8eaed] text-[#1f1f1f] font-medium shadow-sm transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
        compact ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm'
      }`}
      style={{ fontFamily: "'Roboto', 'Plus Jakarta Sans', arial, sans-serif" }}
    >
      <span className="gsi-material-button-icon w-[18px] h-[18px] shrink-0 block">
        <svg
          version="1.1"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          style={{ display: 'block', width: '100%', height: '100%' }}
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      </span>
      <span className="gsi-material-button-contents whitespace-nowrap">{label}</span>
    </button>
  );
};

export const GoogleLoginSheetModal: React.FC<GoogleLoginSheetModalProps> = ({
  isOpen,
  onClose,
  language,
  user,
  accessToken,
  needsAuth,
  isLoggingIn,
  authError,
  onSignIn,
  onSignOut,
}) => {
  const isGu = language === 'gu';

  const [sheetInput, setSheetInput] = useState<string>(() => {
    try {
      return localStorage.getItem(SAVED_SHEET_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [newSheetTitle, setNewSheetTitle] = useState('Voice of Valod - Google Login Logs');
  const [sheetMeta, setSheetMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);

  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [isSavingRow, setIsSavingRow] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Explicit user confirmation dialog state before mutating/creating a Google Sheet
  const [pendingAction, setPendingAction] = useState<
    | { type: 'create'; title: string }
    | { type: 'append'; spreadsheetId: string; spreadsheetTitle: string; tabTitle: string; record: LoginRecordPayload }
    | null
  >(null);

  const buildCurrentLoginRecord = (): LoginRecordPayload => ({
    timestampIst: new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    displayName: user?.displayName || 'Google User',
    email: user?.email || '',
    uid: user?.uid || '',
    provider: 'google.com',
    appUrl: typeof window !== 'undefined' ? window.location.origin : '',
  });

  const handleLoadSpreadsheet = async (rawIdOrUrl?: string) => {
    if (!accessToken) return;
    const parsedId = parseSpreadsheetId(rawIdOrUrl ?? sheetInput);
    if (!parsedId) {
      setSheetError(
        isGu
          ? 'કૃપા કરીને માન્ય Google Sheet URL અથવા Spreadsheet ID દાખલ કરો.'
          : 'Please enter a valid Google Sheet URL or Spreadsheet ID.'
      );
      return;
    }

    setIsLoadingSheet(true);
    setSheetError(null);
    setSaveSuccessMsg(null);
    try {
      const meta = await fetchSpreadsheetMetadata(parsedId, accessToken);
      setSheetMeta(meta);
      const firstTab = meta.sheets[0]?.title || '';
      setSelectedTab(firstTab);
      try {
        localStorage.setItem(SAVED_SHEET_ID_KEY, meta.spreadsheetId);
      } catch {}
      setSheetInput(meta.spreadsheetId);
      if (firstTab) {
        const rows = await readSheetRows(meta.spreadsheetId, firstTab, accessToken);
        setSheetRows(rows);
      } else {
        setSheetRows([]);
      }
    } catch (err: any) {
      setSheetError(err?.message || 'Unable to load Google Sheet.');
    } finally {
      setIsLoadingSheet(false);
    }
  };

  useEffect(() => {
    if (isOpen && accessToken && sheetInput && !sheetMeta) {
      handleLoadSpreadsheet(sheetInput);
    }
  }, [isOpen, accessToken]);

  const handleSelectTab = async (tabTitle: string) => {
    setSelectedTab(tabTitle);
    if (!accessToken || !sheetMeta) return;
    setIsLoadingSheet(true);
    setSheetError(null);
    try {
      const rows = await readSheetRows(sheetMeta.spreadsheetId, tabTitle, accessToken);
      setSheetRows(rows);
    } catch (err: any) {
      setSheetError(err?.message || 'Unable to read tab rows.');
    } finally {
      setIsLoadingSheet(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction || !accessToken) return;
    setIsSavingRow(true);
    setSheetError(null);
    setSaveSuccessMsg(null);
    try {
      if (pendingAction.type === 'create') {
        const created = await createLoginSpreadsheet(pendingAction.title, accessToken);
        setSheetMeta(created);
        const firstTab = created.sheets[0]?.title || 'Login Logs';
        setSelectedTab(firstTab);
        setSheetInput(created.spreadsheetId);
        try {
          localStorage.setItem(SAVED_SHEET_ID_KEY, created.spreadsheetId);
        } catch {}

        // Also append the user's current login row right away since user confirmed creation & logging
        const record = buildCurrentLoginRecord();
        await appendLoginRowToSheet(created.spreadsheetId, firstTab, record, accessToken);
        const rows = await readSheetRows(created.spreadsheetId, firstTab, accessToken);
        setSheetRows(rows);
        setSaveSuccessMsg(
          isGu
            ? `નવી Google Sheet "${created.title}" બની ગઈ અને તમારો લોગિન ડેટા સેવ થઈ ગયો છે!`
            : `Created "${created.title}" and saved your login record to Google Sheets!`
        );
      } else if (pendingAction.type === 'append') {
        await appendLoginRowToSheet(
          pendingAction.spreadsheetId,
          pendingAction.tabTitle,
          pendingAction.record,
          accessToken
        );
        const rows = await readSheetRows(
          pendingAction.spreadsheetId,
          pendingAction.tabTitle,
          accessToken
        );
        setSheetRows(rows);
        setSaveSuccessMsg(
          isGu
            ? `લોગિન ડેટા "${pendingAction.spreadsheetTitle}" (${pendingAction.tabTitle}) માં સફળતાપૂર્વક સેવ થયો!`
            : `Login record saved to "${pendingAction.spreadsheetTitle}" (${pendingAction.tabTitle})!`
        );
      }
      setPendingAction(null);
    } catch (err: any) {
      setSheetError(err?.message || 'Failed to save data to Google Sheet.');
    } finally {
      setIsSavingRow(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="bg-slate-950 px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate font-['Noto_Sans_Gujarati',sans-serif]">
                {isGu
                  ? 'Google લોગિન & મારી Google Sheet માં ડેટા સેવ'
                  : 'Google Sign-In & Save Login Data to Google Sheet'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isGu
                  ? 'તમારા Google એકાઉન્ટથી સાઇન ઇન કરો અને સીધી Google Sheet માં લોગિન રેકોર્ડ સાચવો'
                  : 'Authenticate with Google and save login records directly to your Google Sheet'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Step 1: Google Sign-In Status */}
          <section className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {user && !needsAuth && accessToken ? (
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Google User'}
                      className="w-11 h-11 rounded-full border border-emerald-500/50 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0">
                      {(user.displayName || user.email || 'G')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-white truncate">
                        {user.displayName || 'Google Account'}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded">
                        <ShieldCheck className="w-3 h-3" />
                        {isGu ? 'કનેક્ટેડ' : 'Connected'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{user.email}</p>
                    <p className="text-[10px] text-slate-500 font-mono truncate">UID: {user.uid}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white font-['Noto_Sans_Gujarati',sans-serif]">
                    {user && needsAuth
                      ? isGu
                        ? `${user.email} — Google Sheets પરવાનગી રિફ્રેશ કરો`
                        : `${user.email} — Re-connect to authorize Google Sheets`
                      : isGu
                      ? 'પગલું ૧: તમારા Google એકાઉન્ટથી લોગિન કરો'
                      : 'Step 1: Sign in with your Google Account'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isGu
                      ? 'સુરક્ષા માટે એક્સેસ ટોકન માત્ર બ્રાઉઝરની મેમરીમાં રહે છે.'
                      : 'Access tokens are held strictly in memory for your security.'}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-2 shrink-0">
                {user && !needsAuth && accessToken ? (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isGu ? 'સાઇન આઉટ' : 'Sign out'}</span>
                  </button>
                ) : (
                  <GoogleSignInMaterialButton
                    onClick={onSignIn}
                    disabled={isLoggingIn}
                    label={
                      isLoggingIn
                        ? isGu
                          ? 'સાઇન ઇન થાય છે...'
                          : 'Signing in...'
                        : 'Sign in with Google'
                    }
                  />
                )}
              </div>
            </div>

            {authError && (
              <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}
          </section>

          {/* Step 2: Select or Create Google Sheet + Save Login Data */}
          {user && accessToken && !needsAuth && (
            <section className="space-y-4">
              {/* Create New Sheet OR Connect Existing Sheet */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isGu ? 'નવી Google Sheet બનાવો' : 'Create New Google Sheet'}</span>
                  </h4>
                  <input
                    type="text"
                    value={newSheetTitle}
                    onChange={(e) => setNewSheetTitle(e.target.value)}
                    placeholder="Voice of Valod - Google Login Logs"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={isSavingRow || !newSheetTitle.trim()}
                    onClick={() =>
                      setPendingAction({
                        type: 'create',
                        title: newSheetTitle.trim(),
                      })
                    }
                    className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {isGu ? 'નવી Sheet બનાવો & લોગિન સેવ કરો' : 'Create Sheet & Save Login'}
                    </span>
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Table2 className="w-3.5 h-3.5" />
                    <span>{isGu ? 'મારી હાજર Google Sheet લિંક કરો' : 'Link Existing Google Sheet'}</span>
                  </h4>
                  <input
                    type="text"
                    value={sheetInput}
                    onChange={(e) => setSheetInput(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/... or Sheet ID"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    disabled={isLoadingSheet || !sheetInput.trim()}
                    onClick={() => handleLoadSpreadsheet()}
                    className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                  >
                    {isLoadingSheet ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>{isGu ? 'Google Sheet લોડ કરો' : 'Load Google Sheet'}</span>
                  </button>
                </div>
              </div>

              {sheetError && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{sheetError}</span>
                </div>
              )}

              {saveSuccessMsg && (
                <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{saveSuccessMsg}</span>
                </div>
              )}

              {/* Connected Spreadsheet Details & Save Login Row Trigger */}
              {sheetMeta && (
                <div className="bg-slate-950 border border-emerald-500/35 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-emerald-400 font-semibold block">
                        {isGu ? 'કનેક્ટેડ Google Sheet:' : 'Connected Google Sheet:'}
                      </span>
                      <h4 className="text-sm font-bold text-white">{sheetMeta.title}</h4>
                    </div>
                    <a
                      href={sheetMeta.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{isGu ? 'Google Sheet ખોલો' : 'Open Sheet'}</span>
                    </a>
                  </div>

                  {/* Sheet Tab Selector (Never hardcoded "Sheet1") */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <label className="text-xs text-slate-400 font-semibold shrink-0">
                      {isGu ? 'શીટ ટેબ પસંદ કરો:' : 'Select Sheet Tab:'}
                    </label>
                    <select
                      value={selectedTab}
                      onChange={(e) => handleSelectTab(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      {sheetMeta.sheets.map((s) => (
                        <option key={s.sheetId} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isSavingRow || !selectedTab}
                      onClick={() =>
                        setPendingAction({
                          type: 'append',
                          spreadsheetId: sheetMeta.spreadsheetId,
                          spreadsheetTitle: sheetMeta.title,
                          tabTitle: selectedTab,
                          record: buildCurrentLoginRecord(),
                        })
                      }
                      className="min-h-[38px] px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white text-xs font-bold shadow flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>
                        {isGu ? 'આ લોગિન Google Sheet માં સેવ કરો' : 'Save Login to Google Sheet'}
                      </span>
                    </button>
                  </div>

                  {/* Live Rows Preview */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {isGu
                          ? `ટેબ "${selectedTab}" માં સેવ કરેલ રેકોર્ડ્સ (${sheetRows.length} પંક્તિઓ):`
                          : `Saved Rows in "${selectedTab}" (${sheetRows.length} rows):`}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectTab(selectedTab)}
                        className="text-sky-400 hover:underline font-semibold"
                      >
                        {isGu ? 'રીફ્રેશ' : 'Refresh'}
                      </button>
                    </div>
                    {sheetRows.length === 0 ? (
                      <p className="text-xs text-slate-500 italic">
                        {isGu
                          ? 'આ ટેબમાં હજુ સુધી કોઈ ડેટા નથી.'
                          : 'No rows found in this tab yet.'}
                      </p>
                    ) : (
                      <div className="overflow-x-auto border border-slate-800 rounded-lg max-h-48">
                        <table className="w-full text-left text-[11px] text-slate-300">
                          <thead className="bg-slate-900 text-slate-200 font-bold">
                            <tr>
                              {sheetRows[0].map((cell, idx) => (
                                <th key={idx} className="px-2.5 py-1.5 border-b border-slate-800 whitespace-nowrap">
                                  {cell}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sheetRows.slice(1).map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-slate-800/60 last:border-0">
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="px-2.5 py-1.5 whitespace-nowrap">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Dialog before modifying/creating Google Sheet */}
      {pendingAction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-amber-500/50 p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-white font-['Noto_Sans_Gujarati',sans-serif]">
              {pendingAction.type === 'create'
                ? isGu
                  ? 'નવી Google Sheet બનાવવાની ખાતરી કરો'
                  : 'Confirm Creating New Google Sheet'
                : isGu
                ? 'Google Sheet અપડેટ કરવાની ખાતરી કરો'
                : 'Confirm Saving Login Data to Google Sheet'}
            </h3>

            <div className="text-xs text-slate-300 space-y-2 bg-slate-950 border border-slate-800 rounded-lg p-3">
              {pendingAction.type === 'create' ? (
                <p>
                  {isGu
                    ? `તમારા Google Drive માં "${pendingAction.title}" નામની નવી સ્પ્રેડશીટ બનાવવામાં આવશે અને નીચેનો લોગિન ડેટા પ્રથમ પંક્તિમાં ઉમેરવામાં આવશે:`
                    : `This will create a new Google Sheet named "${pendingAction.title}" and add your current login record:`}
                </p>
              ) : (
                <p>
                  {isGu
                    ? `સ્પ્રેડશીટ "${pendingAction.spreadsheetTitle}" ના ટેબ "${pendingAction.tabTitle}" માં નીચેની લોગિન વિગત ઉમેરવામાં આવશે:`
                    : `This will append the following login row to "${pendingAction.spreadsheetTitle}" (tab: "${pendingAction.tabTitle}"):`}
                </p>
              )}
              <ul className="space-y-1 text-[11px] font-mono text-emerald-300 pt-1">
                <li>Name: {user?.displayName || 'Google User'}</li>
                <li>Email: {user?.email}</li>
                <li>UID: {user?.uid}</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSavingRow}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
              >
                {isGu ? 'રદ કરો' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSavingRow}
                onClick={executeConfirmedAction}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50"
              >
                {isSavingRow && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {isGu ? 'હા, Google Sheet માં સેવ કરો' : 'Confirm & Save'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
