const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";

export function getApiUrl(): string {
  return apiUrl.replace(/\/$/, "");
}

export function authHeaders(token: string | null): HeadersInit {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  token: string | null
): Promise<T> {
  const res = await fetch(`${getApiUrl()}${path}`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data === "object" && data && "error" in data
        ? String((data as { error: unknown }).error)
        : res.statusText;
    throw new Error(msg);
  }
  return data as T;
}

export async function apiGet<T>(path: string, token: string | null): Promise<T> {
  const res = await fetch(`${getApiUrl()}${path}`, {
    headers: authHeaders(token),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data === "object" && data && "error" in data
        ? String((data as { error: unknown }).error)
        : res.statusText;
    throw new Error(msg);
  }
  return data as T;
}

/** Backend returns 403 + { allowed: false } when users are not friends. */
export async function canChatWith(
  otherUserId: string,
  token: string | null
): Promise<boolean> {
  const res = await fetch(
    `${getApiUrl()}/api/chat/can-chat/${encodeURIComponent(otherUserId)}`,
    { headers: authHeaders(token) }
  );
  if (res.status === 403) return false;
  const data = (await res.json().catch(() => ({}))) as { allowed?: boolean };
  if (!res.ok) {
    throw new Error(
      typeof data === "object" && data && "error" in data
        ? String((data as { error: unknown }).error)
        : res.statusText
    );
  }
  return data.allowed === true;
}
