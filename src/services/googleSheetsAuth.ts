import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { safeParseJson } from './safeJson';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
// Strictly in-memory token cache — never stored in localStorage or sessionStorage
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Google Sign-In succeeded, but no Google Sheets access permission token was returned. Please try again and allow Google Sheets access.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logoutGoogle = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};

export interface LoginRecordPayload {
  timestampIst: string;
  displayName: string;
  email: string;
  uid: string;
  provider: string;
  appUrl: string;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabInfo[];
}

export function parseSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{15,}$/.test(trimmed)) return trimmed;
  return null;
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export async function fetchSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  const parsed = await safeParseJson(res);
  const data = parsed.data;
  if (!res.ok || !data) {
    if (res.status === 401) clearAccessToken();
    throw new Error(data?.error?.message || `Failed to load spreadsheet (${res.status})`);
  }
  const sheets: SheetTabInfo[] = Array.isArray(data.sheets)
    ? data.sheets.map((s: any) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title || 'Log',
      }))
    : [];
  return {
    spreadsheetId: data.spreadsheetId || spreadsheetId,
    title: data.properties?.title || 'Google Sheet',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
    sheets,
  };
}

export async function createLoginSpreadsheet(
  title: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: title.trim() || 'Voice of Valod - Google Login Logs',
      },
      sheets: [
        {
          properties: {
            title: 'Login Logs',
          },
        },
      ],
    }),
  });
  const parsed = await safeParseJson(res);
  const data = parsed.data;
  if (!res.ok || !data) {
    if (res.status === 401) clearAccessToken();
    throw new Error(data?.error?.message || `Failed to create spreadsheet (${res.status})`);
  }

  const meta: SpreadsheetMetadata = {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title,
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(data.spreadsheetId)}/edit`,
    sheets: Array.isArray(data.sheets)
      ? data.sheets.map((s: any) => ({
          sheetId: s.properties?.sheetId ?? 0,
          title: s.properties?.title || 'Login Logs',
        }))
      : [{ sheetId: 0, title: 'Login Logs' }],
  };

  // Write clean header row to the brand-new sheet
  const firstTab = meta.sheets[0]?.title || 'Login Logs';
  const headerRange = encodeURIComponent(`${escapeSheetTitle(firstTab)}!A1:F1`);
  const headerRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      meta.spreadsheetId
    )}/values/${headerRange}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [
          ['Login Timestamp (IST)', 'Full Name', 'Email Address', 'Google User ID', 'Auth Provider', 'App URL'],
        ],
      }),
    }
  );
  if (!headerRes.ok) {
    const hErr = (await safeParseJson(headerRes)).data || {};
    throw new Error(hErr?.error?.message || `Failed to write sheet headers (${headerRes.status})`);
  }

  return meta;
}

export async function readSheetRows(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<string[][]> {
  const range = encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!A1:F25`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  const parsed = await safeParseJson(res);
  const data = parsed.data;
  if (!res.ok || !data) {
    if (res.status === 401) clearAccessToken();
    throw new Error(data?.error?.message || `Failed to read rows (${res.status})`);
  }
  return Array.isArray(data.values) ? data.values : [];
}

export async function appendLoginRowToSheet(
  spreadsheetId: string,
  sheetTitle: string,
  record: LoginRecordPayload,
  accessToken: string
): Promise<{ updatedRange: string }> {
  // Check if A1:F1 already has headers; if empty, add headers first
  const existing = await readSheetRows(spreadsheetId, sheetTitle, accessToken);
  if (existing.length === 0) {
    const headerRange = encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!A1:F1`);
    const headerRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${headerRange}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [
            ['Login Timestamp (IST)', 'Full Name', 'Email Address', 'Google User ID', 'Auth Provider', 'App URL'],
          ],
        }),
      }
    );
    if (!headerRes.ok) {
      const hErr = (await safeParseJson(headerRes)).data || {};
      throw new Error(hErr?.error?.message || `Failed to initialize headers (${headerRes.status})`);
    }
  }

  const appendRange = encodeURIComponent(`${escapeSheetTitle(sheetTitle)}!A:F`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${appendRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [
          [
            record.timestampIst,
            record.displayName,
            record.email,
            record.uid,
            record.provider,
            record.appUrl,
          ],
        ],
      }),
    }
  );
  const parsed = await safeParseJson(res);
  const data = parsed.data;
  if (!res.ok || !data) {
    if (res.status === 401) clearAccessToken();
    throw new Error(data?.error?.message || `Failed to append login record (${res.status})`);
  }
  return {
    updatedRange: data?.updates?.updatedRange || `${sheetTitle}!A:F`,
  };
}
