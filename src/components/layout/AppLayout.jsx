import { useState } from 'react';
import { SidebarNav } from './SidebarNav';
import { TopBar } from './TopBar';
import './AppLayout.css';

export function AppLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const toggleSidebar = () => setSidebarOpen((prev) => !prev);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-shell">
      <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <SidebarNav isOpen={sidebarOpen} onNavigate={closeSidebar} />
      </aside>
      <div className="app-main">
        <TopBar onToggleSidebar={toggleSidebar} />
        <main className="app-content">{children}</main>
      </div>
      {sidebarOpen && <div className="sidebar-overlay" onClick={closeSidebar} aria-hidden="true" />}
    </div>
  );
}


