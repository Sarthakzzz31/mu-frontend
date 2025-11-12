import { Link } from 'react-router-dom';
import './QuickAction.css';

export function QuickAction({ to, label, description }) {
  return (
    <Link to={to} className="quick-action">
      <p className="quick-action-label">{label}</p>
      {description && <p className="quick-action-desc">{description}</p>}
    </Link>
  );
}


