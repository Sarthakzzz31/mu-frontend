import './TopBar.css';
import { useAuth } from '../../context/AuthContext';

export function TopBar({ onToggleSidebar }) {
  const { user, logout } = useAuth();

  return (
    <header className="top-bar">
      <button className="sidebar-toggle" onClick={onToggleSidebar} aria-label="Toggle navigation">
        <span />
        <span />
        <span />
      </button>
      <div className="top-bar-content">
        <div>
          <h2>Exam Department Inventory</h2>
          <p className="muted">University stationery and logistics</p>
        </div>
        {user && (
          <div className="user-badge">
            <div className="avatar">{user.name?.charAt(0)}</div>
            <div>
              <p className="user-name">{user.name}</p>
              <p className="user-role">{user.role}</p>
            </div>
            <button className="outline-btn logout-btn" onClick={logout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}


