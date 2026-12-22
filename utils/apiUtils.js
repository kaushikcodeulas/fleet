/**
 * Safely parse a JSON string, returning a fallback value on failure without throwing
 */
export function safeJsonParse(data, fallback = null) {
  if (data === null || data === undefined) return fallback;
  if (typeof data !== 'string') return data;
  try {
    return JSON.parse(data);
  } catch (error) {
    return fallback;
  }
}

/**
 * Safely execute fetch and parse JSON response.
 * Prevents "SyntaxError: JSON Parse error: Unexpected character: <" when
 * the backend returns HTML error pages (e.g. 404, 500, Apache XAMPP errors).
 */
export async function safeFetchJson(url, options = {}) {
  try {
    const response = await fetch(url, options);
    const text = await response.text();

    try {
      const data = JSON.parse(text);
      return {
        ok: response.ok,
        status: response.status,
        data,
        error: null,
      };
    } catch (parseError) {
      console.warn(`[safeFetchJson] Server returned non-JSON response from ${url}:`, text.slice(0, 150));
      return {
        ok: false,
        status: response.status,
        data: null,
        error: `Server returned non-JSON response (HTTP ${response.status})`,
        rawText: text,
      };
    }
  } catch (networkError) {
    console.warn(`[safeFetchJson] Network error connecting to ${url}:`, networkError.message);
    return {
      ok: false,
      status: 0,
      data: null,
      error: networkError.message || 'Network connection failed',
      rawText: null,
    };
  }
}
