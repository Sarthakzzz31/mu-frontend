import { useEffect, useState } from 'react';
import * as storage from '../api/apiClient';
import { DataTable } from '../components/DataTable';
import { formatDate } from '../utils/format';

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    async function load() {
      const list = await storage.list('audit_logs');
      setLogs(list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));
    }
    load();
  }, []);

  return (
    <div className="page-grid">
      <div>
        <h2>Audit Log</h2>
        <p className="muted">Track every change event across modules.</p>
      </div>
      <DataTable
        columns={[
          { key: 'timestamp', header: 'Timestamp', render: (row) => formatDate(row.timestamp) },
          { key: 'user_name', header: 'User' },
          { key: 'module', header: 'Module' },
          { key: 'action', header: 'Action' },
          { key: 'target_id', header: 'Target ID' },
          { key: 'details', header: 'Details' },
        ]}
        data={logs}
      />
    </div>
  );
}


