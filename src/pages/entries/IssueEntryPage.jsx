import { useEffect, useMemo, useState } from 'react';
import * as storage from '../../api/apiClient';
import { DataTable } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';
import { logAudit } from '../../utils/audit';
import { formatDate } from '../../utils/format';
import { createStockMovement } from '../../utils/stockMovements';
import { MOVEMENT_TYPES, REFERENCE_TYPES } from '../../utils/constants';

const emptyForm = {
  issue_number: '',
  date: new Date().toISOString().slice(0, 10),
  department_id: '',
  issued_by: '',
  issued_to: '',
  purpose: '',
  line_items: [{ item_id: '', quantity: 0 }],
};

export default function IssueEntryPage() {
  const { user } = useAuth();
  const [issues, setIssues] = useState([]);
  const [issueLines, setIssueLines] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [items, setItems] = useState([]);
  const [stockMovements, setStockMovements] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    async function load() {
      const [issueList, issueLineList, departmentList, itemList, movementList] = await Promise.all([
        storage.list('issues'),
        storage.list('issue_line_items'),
        storage.list('departments'),
        storage.list('items'),
        storage.list('stock_movements'),
      ]);
      setIssues(issueList);
      setIssueLines(issueLineList);
      setDepartments(departmentList);
      setItems(itemList);
      setStockMovements(movementList);
    }
    load();
  }, []);

  const issueView = useMemo(() => {
    return issues.map((issue) => {
      const department = departments.find((dept) => dept.id === issue.department_id);
      const lines = issueLines
        .filter((line) => line.issue_id === issue.id)
        .map((line) => ({
          ...line,
          item: items.find((item) => item.id === line.item_id),
        }));
      return {
        ...issue,
        department_name: department?.name ?? '—',
        lines,
      };
    });
  }, [issues, issueLines, departments, items]);

  const openModal = () => {
    setForm({
      ...emptyForm,
      issue_number: `ISS-${new Date().getFullYear()}-${String(issues.length + 1).padStart(3, '0')}`,
      department_id: departments[0]?.id ?? '',
      issued_by: user?.name ?? '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(emptyForm);
  };

  const handleLineChange = (index, key, value) => {
    setForm((prev) => {
      const line_items = prev.line_items.map((line, idx) => (idx === index ? { ...line, [key]: value } : line));
      return { ...prev, line_items };
    });
  };

  const addLine = () => {
    setForm((prev) => ({ ...prev, line_items: [...prev.line_items, { item_id: '', quantity: 0 }] }));
  };

  const removeLine = (index) => {
    setForm((prev) => ({ ...prev, line_items: prev.line_items.filter((_, idx) => idx !== index) }));
  };

  const availableStockMap = useMemo(() => {
    return stockMovements.reduce((acc, movement) => {
      const qty = Number(movement.quantity || 0);
      const current = acc[movement.item_id] ?? 0;
      const next = movement.movement_type === MOVEMENT_TYPES.IN ? current + qty : current - qty;
      acc[movement.item_id] = next;
      return acc;
    }, {});
  }, [stockMovements]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const lines = form.line_items
      .filter((line) => line.item_id && Number(line.quantity) > 0)
      .map((line) => ({ item_id: Number(line.item_id), quantity: Number(line.quantity) }));
    if (!lines.length) {
      window.alert('Add at least one item to issue.');
      return;
    }
    for (const line of lines) {
      const available = availableStockMap[line.item_id] ?? 0;
      if (line.quantity > available) {
        const item = items.find((candidate) => candidate.id === line.item_id);
        window.alert(`Insufficient stock for ${item?.name ?? 'selected item'}. Available: ${available}`);
        return;
      }
    }
    const issuePayload = {
      issue_number: form.issue_number,
      date: form.date,
      department_id: Number(form.department_id),
      issued_by: form.issued_by,
      issued_to: form.issued_to,
      purpose: form.purpose,
      created_at: new Date().toISOString(),
    };
    const issue = await storage.create('issues', issuePayload);
    for (const line of lines) {
      await storage.create('issue_line_items', {
        issue_id: issue.id,
        item_id: line.item_id,
        quantity: line.quantity,
      });
      await createStockMovement({
        item_id: line.item_id,
        movement_type: MOVEMENT_TYPES.OUT,
        reference_type: REFERENCE_TYPES.ISSUE,
        reference_id: issue.id,
        quantity: line.quantity,
      });
    }
    await logAudit({
      user,
      action: 'create',
      module: 'issues',
      targetId: issue.id,
      details: `Issued items under ${issue.issue_number}`,
    });
    const [issueList, issueLineList, movementList] = await Promise.all([
      storage.list('issues'),
      storage.list('issue_line_items'),
      storage.list('stock_movements'),
    ]);
    setIssues(issueList);
    setIssueLines(issueLineList);
    setStockMovements(movementList);
    closeModal();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Item Issues</h2>
          <p className="muted">Distribute stationery to departments with stock validation.</p>
        </div>
        <button className="primary-btn" onClick={openModal}>
          New Issue
        </button>
      </div>
      <DataTable
        columns={[
          { key: 'issue_number', header: 'Issue No.' },
          { key: 'date', header: 'Date', render: (row) => formatDate(row.date) },
          { key: 'department_name', header: 'Department' },
          { key: 'issued_to', header: 'Issued To' },
          {
            key: 'lines',
            header: 'Items',
            render: (row) => (
              <ul className="inline-list">
                {row.lines.map((line) => (
                  <li key={line.id}>
                    {line.item?.name ?? 'Unknown'} ({line.quantity})
                  </li>
                ))}
              </ul>
            ),
          },
        ]}
        data={issueView}
      />

      <Modal
        title="New Issue"
        isOpen={isModalOpen}
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="outline-btn" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" form="issue-form">
              Record Issue
            </button>
          </>
        }
      >
        <form id="issue-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="form-grid two-column">
            <div>
              <label className="form-label" htmlFor="issue-number">
                Issue Number
              </label>
              <input
                id="issue-number"
                className="input-field"
                value={form.issue_number}
                onChange={(event) => setForm((prev) => ({ ...prev, issue_number: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="issue-date">
                Date
              </label>
              <input
                id="issue-date"
                type="date"
                className="input-field"
                value={form.date}
                onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
                required
              />
            </div>
            <div>
              <label className="form-label" htmlFor="issue-dept">
                Department
              </label>
              <select
                id="issue-dept"
                className="input-field"
                value={form.department_id}
                onChange={(event) => setForm((prev) => ({ ...prev, department_id: Number(event.target.value) }))}
                required
              >
                <option value="">Select department</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="issued-by">
                Issued By
              </label>
              <input
                id="issued-by"
                className="input-field"
                value={form.issued_by}
                onChange={(event) => setForm((prev) => ({ ...prev, issued_by: event.target.value }))}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="issued-to">
                Issued To
              </label>
              <input
                id="issued-to"
                className="input-field"
                value={form.issued_to}
                onChange={(event) => setForm((prev) => ({ ...prev, issued_to: event.target.value }))}
              />
            </div>
            <div className="full-width">
              <label className="form-label" htmlFor="issue-purpose">
                Purpose
              </label>
              <textarea
                id="issue-purpose"
                rows="3"
                className="input-field"
                value={form.purpose}
                onChange={(event) => setForm((prev) => ({ ...prev, purpose: event.target.value }))}
              />
            </div>
          </div>

          <div className="card">
            <h3>Issue Lines</h3>
            <div className="line-items">
              {form.line_items.map((line, index) => {
                const available = line.item_id ? availableStockMap[line.item_id] ?? 0 : 0;
                return (
                  <div className="line-item-row" key={index}>
                    <select
                      className="input-field"
                      value={line.item_id}
                      onChange={(event) => handleLineChange(index, 'item_id', Number(event.target.value))}
                    >
                      <option value="">Select item</option>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} (Available: {availableStockMap[item.id] ?? 0})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      className="input-field"
                      value={line.quantity}
                      onChange={(event) => handleLineChange(index, 'quantity', Number(event.target.value))}
                    />
                    <span className="muted">Available: {available}</span>
                    <button className="outline-btn" type="button" onClick={() => removeLine(index)} disabled={form.line_items.length === 1}>
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
            <button className="outline-btn" type="button" onClick={addLine}>
              Add Line
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}


