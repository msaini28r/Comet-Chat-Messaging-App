import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? "nav-link active" : "nav-link";

export function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">Friend Chat</div>
        <nav className="main-nav">
          <NavLink to="/users" className={linkClass}>
            Users
          </NavLink>
          <NavLink to="/requests" className={linkClass}>
            Friend requests
          </NavLink>
          <NavLink to="/conversations" className={linkClass}>
            Conversations
          </NavLink>
        </nav>
        <div className="header-user">
          <span className="user-label">{user?.displayName}</span>
          <button
            type="button"
            className="btn ghost"
            onClick={() => void logout()}
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
