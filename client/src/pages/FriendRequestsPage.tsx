import { useCallback, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { apiGet, apiPost, getApiUrl } from "../api/client";
import { useAuth } from "../auth/AuthContext";

type Incoming = {
  id: string;
  createdAt: string;
  fromUser: { id: string; displayName: string; email: string };
};

export function FriendRequestsPage() {
  const { token } = useAuth();
  const [incoming, setIncoming] = useState<Incoming[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const list = await apiGet<Incoming[]>("/api/friends/requests/incoming", token);
      setIncoming(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load requests");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!token) return;
    const socket: Socket = io(getApiUrl(), {
      auth: { token },
      transports: ["websocket", "polling"],
    });
    socket.on("friend-request:new", () => {
      void load();
    });
    socket.on("friend-request:accepted", () => {
      void load();
    });
    return () => {
      socket.disconnect();
    };
  }, [token, load]);

  async function accept(id: string) {
    if (!token) return;
    setBusyId(id);
    try {
      await apiPost(`/api/friends/requests/${id}/accept`, {}, token);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Accept failed");
    } finally {
      setBusyId(null);
    }
  }

  async function reject(id: string) {
    if (!token) return;
    setBusyId(id);
    try {
      await apiPost(`/api/friends/requests/${id}/reject`, {}, token);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Friend requests</h1>
        <p className="lede">
          New requests appear here in real time. Accept to become friends and chat.
        </p>
      </div>
      {error ? <p className="form-error">{error}</p> : null}
      <ul className="request-list">
        {incoming.map((r) => (
          <li key={r.id} className="request-row">
            <div>
              <div className="user-name">{r.fromUser.displayName}</div>
              <div className="user-meta">{r.fromUser.email}</div>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="btn primary"
                disabled={busyId === r.id}
                onClick={() => void accept(r.id)}
              >
                Accept
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={busyId === r.id}
                onClick={() => void reject(r.id)}
              >
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
      {incoming.length === 0 && !error ? (
        <p className="empty-hint">No pending requests.</p>
      ) : null}
    </div>
  );
}
