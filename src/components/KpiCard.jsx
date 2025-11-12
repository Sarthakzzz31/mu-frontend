import './KpiCard.css';

export function KpiCard({ label, value, subtitle, accent = 'info' }) {
  return (
    <div className={`kpi-card accent-${accent}`}>
      <p className="kpi-label">{label}</p>
      <h3 className="kpi-value">{value}</h3>
      {subtitle && <p className="kpi-subtitle">{subtitle}</p>}
    </div>
  );
}


