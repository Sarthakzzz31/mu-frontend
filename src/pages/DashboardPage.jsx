import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as storage from '../api/apiClient';
import { KpiCard } from '../components/KpiCard';
import { QuickAction } from '../components/QuickAction';
import { DataTable } from '../components/DataTable';
import { formatDate } from '../utils/format';
import { totalStockQuantity } from '../utils/stock';
import './DashboardPage.css';

export default function DashboardPage() {
  const [items, setItems] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [bills, setBills] = useState([]);
  const [issues, setIssues] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);

  useEffect(() => {
    async function load() {
      const [itemList, poList, billList, issueList, movementList] = await Promise.all([
        storage.list('items'),
        storage.list('pos'),
        storage.list('bills'),
        storage.list('issues'),
        storage.list('stock_movements'),
      ]);
      setItems(itemList);
      setPurchaseOrders(poList);
      setBills(billList);
      setIssues(issueList);
      setStockMovements(movementList);
    }
    load();
  }, []);

  const pendingPOs = purchaseOrders.filter((po) => po.status !== 'completed').length;
  const pendingBills = bills.filter((bill) => !bill.paid_flag).length;
  const recentIssues = [...issues]
    .sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at))
    .slice(0, 5);

  const kpis = [
    { label: 'Distinct Items', value: items.length, accent: 'info' },
    { label: 'Total Stock Units', value: totalStockQuantity(stockMovements), accent: 'success' },
    { label: 'Pending Purchase Orders', value: pendingPOs, accent: 'warning' },
    { label: 'Pending Bills', value: pendingBills, accent: 'neutral' },
  ];

  return (
    <div className="dashboard">
      <section className="dashboard-section">
        <h2>Overview</h2>
        <div className="kpi-grid">
          {kpis.map((kpi) => (
            <KpiCard key={kpi.label} {...kpi} />
          ))}
        </div>
      </section>

      <section className="dashboard-section">
        <h2>Quick Actions</h2>
        <div className="quick-actions-grid">
          <QuickAction to="/entries/purchase-orders" label="Create Purchase Order" description="Record new stationery needs" />
          <QuickAction to="/entries/challans" label="Record Goods Receipt" description="Capture challan and received quantities" />
          <QuickAction to="/entries/bills" label="Submit Bill" description="Prepare vendor bill for accounts" />
          <QuickAction to="/entries/issues" label="Issue Items" description="Send stationery to departments" />
        </div>
      </section>

      <section className="dashboard-section">
        <div className="card">
          <div className="section-header">
            <div>
              <h2>Recent Issues</h2>
              <p className="muted">Latest five issue transactions</p>
            </div>
            <Link to="/entries/issues" className="outline-btn">
              View all
            </Link>
          </div>
          <DataTable
            columns={[
              { key: 'issue_number', header: 'Issue No.' },
              { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
              { key: 'department', header: 'Department', render: (row) => row.department_name || row.department_id },
              { key: 'issued_to', header: 'Issued To' },
            ]}
            data={recentIssues.map((issue) => ({
              ...issue,
              department_name: issue.department_name,
            }))}
            emptyMessage="No issues recorded yet."
          />
        </div>
      </section>
    </div>
  );
}


