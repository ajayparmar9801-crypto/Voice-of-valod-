export interface SafeJsonResult<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  rawText: string;
  isHtml: boolean;
}

export async function safeParseJson<T = any>(response: Response): Promise<SafeJsonResult<T>> {
  try {
    const text = await response.text();
    const trimmed = (text || '').trim();
    const isHtml = /^<(!doctype|html|head|body)/i.test(trimmed);
    if (!trimmed) {
      return {
        ok: response.ok,
        status: response.status,
        data: null,
        rawText: text,
        isHtml: false,
      };
    }
    try {
      const data = JSON.parse(trimmed) as T;
      return {
        ok: response.ok,
        status: response.status,
        data,
        rawText: text,
        isHtml: false,
      };
    } catch {
      return {
        ok: false,
        status: response.status,
        data: null,
        rawText: text,
        isHtml,
      };
    }
  } catch {
    return {
      ok: false,
      status: response.status,
      data: null,
      rawText: '',
      isHtml: false,
    };
  }
}
