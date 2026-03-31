import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import {
  CometChatUIKit,
  UIKitSettingsBuilder,
} from "@cometchat/chat-uikit-react";
import "@cometchat/chat-uikit-react/css-variables.css";
import { useAuth } from "../auth/AuthContext";
import { apiGet } from "../api/client";
import { enqueueCometChat } from "./cometChatLock";

function formatChatInitError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  if (typeof e === "object" && e !== null && "message" in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === "string" && m.length) return m;
  }
  if (typeof e === "object" && e !== null && "code" in e && "name" in e) {
    try {
      return JSON.stringify(e);
    } catch {
      /* ignore */
    }
  }
  return "Chat initialization failed (see browser console)";
}

export function CometChatGate() {
  const { token, user } = useAuth();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !user?.id) return;

    setReady(false);
    setError(null);

    const appId = import.meta.env.VITE_COMETCHAT_APP_ID as string | undefined;
    const region = (import.meta.env.VITE_COMETCHAT_REGION as string) || "us";
    const authKey = import.meta.env.VITE_COMETCHAT_AUTH_KEY as string | undefined;

    if (!appId || !authKey) {
      setError(
        "Set VITE_COMETCHAT_APP_ID and VITE_COMETCHAT_AUTH_KEY in client/.env"
      );
      return;
    }

    let cancelled = false;

    const run = enqueueCometChat(async () => {
      try {
        if (!CometChatUIKit.isInitialized()) {
          const settings = new UIKitSettingsBuilder()
            .setAppId(appId)
            .setRegion(region)
            .setAuthKey(authKey)
            .subscribePresenceForAllUsers()
            .build();
          await CometChatUIKit.init(settings);
        }

        if (cancelled) {
          await CometChatUIKit.logout().catch(() => undefined);
          return;
        }

        const loggedIn = await CometChatUIKit.getLoggedinUser();
        if (cancelled) {
          await CometChatUIKit.logout().catch(() => undefined);
          return;
        }

        if (loggedIn?.getUid() === user.id) {
          if (!cancelled) setReady(true);
          return;
        }

        if (loggedIn) {
          await CometChatUIKit.logout();
        }

        if (cancelled) return;

        const { authToken } = await apiGet<{ uid: string; authToken: string }>(
          "/api/chat/cometchat-token",
          token
        );

        if (cancelled) {
          await CometChatUIKit.logout().catch(() => undefined);
          return;
        }

        await CometChatUIKit.loginWithAuthToken(authToken);
        if (!cancelled) setReady(true);
      } catch (e) {
        console.error("CometChat init:", e);
        if (!cancelled) setError(formatChatInitError(e));
      }
    });

    void run;

    return () => {
      cancelled = true;
      void enqueueCometChat(async () => {
        await CometChatUIKit.logout().catch(() => undefined);
      });
    };
  }, [token, user?.id]);

  if (error) {
    return (
      <div className="panel center-message error-panel">
        <h2>Chat setup</h2>
        <p>{error}</p>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="panel center-message">
        <p>Connecting to chat…</p>
      </div>
    );
  }

  return <Outlet />;
}
