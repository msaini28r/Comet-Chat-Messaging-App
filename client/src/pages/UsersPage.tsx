import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiGet, apiPost } from "../api/client";
import { useAuth } from "../auth/AuthContext";

type DiscoverUser = {
  id: string;
  email: string;
  displayName: string;
  relation: "none" | "friends" | "request_sent" | "request_received";
};

export function UsersPage() {
  const { token } = useAuth();
  const [users, setUsers] = useState<DiscoverUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const list = await apiGet<DiscoverUser[]>("/api/users", token);
      setUsers(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function sendRequest(toUserId: string) {
    if (!token) return;
    setBusyId(toUserId);
    try {
      await apiPost("/api/friends/requests", { toUserId }, token);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusyId(null);
    }
  }

  function relationLabel(u: DiscoverUser): string {
    switch (u.relation) {
      case "friends":
        return "Friends";
      case "request_sent":
        return "Request sent";
      case "request_received":
        return "Wants to connect — check Friend requests";
      default:
        return "Not connected";
    }
  }

  return (
    <div className="page users-page">
      <div className="page-header">
        <h1>Users</h1>
        <p className="lede">
          Discover people on the platform. Only friends can open a chat.
        </p>
      </div>
      {error ? <p className="form-error">{error}</p> : null}
      <ul className="user-list">
        {users.map((u) => (
          <li key={u.id} className="user-row">
            <div>
              <div className="user-name">{u.displayName}</div>
              <div className="user-meta">
                {u.email} · {relationLabel(u)}
              </div>
            </div>
            <div className="row-actions">
              {u.relation === "friends" ? (
                <Link className="btn primary" to={`/conversations?with=${u.id}`}>
                  Open chat
                </Link>
              ) : null}
              {u.relation === "none" ? (
                <button
                  type="button"
                  className="btn secondary"
                  disabled={busyId === u.id}
                  onClick={() => void sendRequest(u.id)}
                >
                  {busyId === u.id ? "Sending…" : "Send friend request"}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {users.length === 0 && !error ? (
        <p className="empty-hint">No other users yet. Register a second account to try requests.</p>
      ) : null}
    </div>
  );
}
