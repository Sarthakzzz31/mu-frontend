import { NavLink } from 'react-router-dom';
import './SidebarNav.css';
import { useAuth } from '../../context/AuthContext';

const navSections = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard' }],
  },
  {
    label: 'Master Data',
    items: [
      { to: '/master/items', label: 'Item Master' },
      { to: '/master/vendors', label: 'Vendor Master' },
      { to: '/master/departments', label: 'Department Master' },
      { to: '/master/users', label: 'User Management', roles: ['admin'] },
    ],
  },
  {
    label: 'Transactions',
    items: [
      { to: '/entries/purchase-orders', label: 'Purchase Orders' },
      { to: '/entries/challans', label: 'Challan Entry' },
      { to: '/entries/bills', label: 'Bill Entry' },
      { to: '/entries/issues', label: 'Item Issues' },
    ],
  },
  {
    label: 'Ledgers & Reports',
    items: [{ to: '/ledgers', label: 'Ledgers & Reports' }],
  },
  {
    label: 'Audit',
    items: [{ to: '/audit', label: 'Audit Log' }],
  },
];

export function SidebarNav({ onNavigate, isOpen }) {
  const { hasRole } = useAuth();
  return (
    <nav className={`sidebar-nav ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-header">
        <div className="logo-circle">ED</div>
        <div>
          <h1>EDIMS</h1>
          <p>Exam Department Inventory</p>
        </div>
      </div>
      <div className="sidebar-sections">
        {navSections.map((section) => (
          <div className="sidebar-section" key={section.label}>
            <p className="section-label">{section.label}</p>
            <ul>
              {section.items
                .filter((item) => !item.roles || item.roles.some((role) => hasRole(role)))
                .map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                      onClick={onNavigate}
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}


