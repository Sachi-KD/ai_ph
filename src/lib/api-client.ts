export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; fields: Record<string, string[] | undefined> };

export async function post<T>(path: string, body: unknown = {}): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await response.json();
    if (response.ok) return { ok: true, data: json };
    return { ok: false, message: json.error.message, fields: json.error.details.fields ?? {} };
  } catch {
    return { ok: false, message: "Could not reach the server. Check your connection.", fields: {} };
  }
}
