import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { CometChatUIKit } from "@cometchat/chat-uikit-react";
import { apiPost } from "../api/client";
import { enqueueCometChat } from "../chat/cometChatLock";

export type User = { id: string; email: string; displayName: string };

type AuthState = {
  token: string | null;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const STORAGE_KEY = "friend-chat-token";
const USER_KEY = "friend-chat-user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEY)
  );
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });

  const persist = useCallback((t: string, u: User) => {
    localStorage.setItem(STORAGE_KEY, t);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    setToken(t);
    setUser(u);
  }, []);

  const clearSdkSession = useCallback(
    () =>
      enqueueCometChat(async () => {
        if (CometChatUIKit.isInitialized()) {
          await CometChatUIKit.logout().catch(() => undefined);
        }
      }),
    []
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiPost<{
        token: string;
        user: User;
      }>("/api/auth/login", { email, password }, null);
      await clearSdkSession();
      persist(data.token, data.user);
    },
    [persist, clearSdkSession]
  );

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      const data = await apiPost<{
        token: string;
        user: User;
      }>("/api/auth/register", { email, password, displayName }, null);
      await clearSdkSession();
      persist(data.token, data.user);
    },
    [persist, clearSdkSession]
  );

  const logout = useCallback(async () => {
    await clearSdkSession();
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, [clearSdkSession]);

  const value = useMemo(
    () => ({ token, user, login, register, logout }),
    [token, user, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
