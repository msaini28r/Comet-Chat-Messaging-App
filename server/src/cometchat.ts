import { assertCometChatConfigured, config, isCometChatConfigured } from "./config.js";

function baseUrl(): string {
  const { appId, region } = config.cometchat;
  return `https://${appId}.api-${region}.cometchat.io/v3`;
}

async function ccFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const key = config.cometchat.restApiKey;
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("Content-Type", "application/json");
  return fetch(`${baseUrl()}${path}`, { ...init, headers });
}

export async function cometchatCreateUser(uid: string, name: string): Promise<void> {
  if (!isCometChatConfigured()) return;
  const res = await ccFetch("/users", {
    method: "POST",
    body: JSON.stringify({ uid, name }),
  });
  if (!res.ok && res.status !== 409) {
    const text = await res.text();
    throw new Error(`CometChat create user failed: ${res.status} ${text}`);
  }
}

export async function cometchatAddFriends(aUid: string, bUid: string): Promise<void> {
  if (!isCometChatConfigured()) return;
  const body = JSON.stringify({
    accepted: [bUid],
    addToConversations: true,
  });
  const [r1, r2] = await Promise.all([
    ccFetch(`/users/${encodeURIComponent(aUid)}/friends`, { method: "POST", body }),
    ccFetch(`/users/${encodeURIComponent(bUid)}/friends`, {
      method: "POST",
      body: JSON.stringify({
        accepted: [aUid],
        addToConversations: true,
      }),
    }),
  ]);
  if (!r1.ok) {
    const t = await r1.text();
    throw new Error(`CometChat add friends (${aUid}): ${r1.status} ${t}`);
  }
  if (!r2.ok) {
    const t = await r2.text();
    throw new Error(`CometChat add friends (${bUid}): ${r2.status} ${t}`);
  }
}

export async function cometchatCreateAuthToken(uid: string): Promise<string> {
  assertCometChatConfigured();
  const res = await ccFetch(
    `/users/${encodeURIComponent(uid)}/auth_tokens`,
    { method: "POST", body: JSON.stringify({}) }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`CometChat auth token failed: ${res.status} ${text}`);
  }
  const json = (await res.json()) as {
    data?: { authToken?: string; auth_token?: string };
  };
  const token = json.data?.authToken ?? json.data?.auth_token;
  if (!token) throw new Error("CometChat auth token response missing token field");
  return token;
}
