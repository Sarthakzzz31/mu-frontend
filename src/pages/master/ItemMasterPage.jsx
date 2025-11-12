import { useState, useEffect } from 'react';
import * as storage from '../../api/apiClient';
import { useStorageCollection } from '../../hooks/useStorageCollection';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../context/AuthContext';
import { logAudit } from '../../utils/audit';
import { generateItemCode } from '../../utils/codeGenerator';

const defaultForm = {
  code: '',
  name: '',
  unit: '',
  description: '',
  reorder_level: 0,
};

export default function ItemMasterPage() {
  const { data: items, refresh } = useStorageCollection('items');
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});

  // Auto-generate code when opening modal for new item
  useEffect(() => {
    if (isModalOpen && !editingId) {
      generateItemCode(items || []).then((code) => {
        setForm((prev) => ({ ...prev, code }));
      });
    }
  }, [isModalOpen, editingId, items]);

  const handleOpen = (item) => {
    if (item) {
      setForm({
        code: item.code,
        name: item.name,
        unit: item.unit,
        description: item.description,
        reorder_level: item.reorder_level,
      });
      setEditingId(item.id);
    } else {
      setForm(defaultForm);
      setEditingId(null);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const handleClose = () => {
    setIsModalOpen(false);
    setForm(defaultForm);
    setEditingId(null);
    setErrors({});
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.code.trim()) nextErrors.code = 'Code is required';
    if (!form.name.trim()) nextErrors.name = 'Name is required';
    if (!form.unit.trim()) nextErrors.unit = 'Unit is required';
    const level = Number(form.reorder_level);
    if (Number.isNaN(level) || level < 0) nextErrors.reorder_level = 'Reorder level must be a non-negative number';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      unit: form.unit.trim(),
      description: form.description.trim(),
      reorder_level: Number(form.reorder_level),
    };
    let record;
    if (editingId) {
      record = await storage.update('items', editingId, payload);
      await logAudit({ user, action: 'update', module: 'items', targetId: editingId, details: `Updated item ${payload.code}` });
    } else {
      record = await storage.create('items', payload);
      await logAudit({ user, action: 'create', module: 'items', targetId: record.id, details: `Created item ${payload.code}` });
    }
    await refresh();
    handleClose();
    return record;
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete item ${item.name}?`)) return;
    await storage.remove('items', item.id);
    await logAudit({ user, action: 'delete', module: 'items', targetId: item.id, details: `Deleted item ${item.code}` });
    await refresh();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Item Master</h2>
          <p className="muted">Manage stationery catalogue and reorder thresholds.</p>
        </div>
        <button className="primary-btn" onClick={() => handleOpen()}>
          Add Item
        </button>
      </div>

      <DataTable
        columns={[
          { key: 'code', header: 'Code' },
          { key: 'name', header: 'Name' },
          { key: 'unit', header: 'Unit' },
          { key: 'description', header: 'Description' },
          { key: 'reorder_level', header: 'Reorder Level' },
        ]}
        data={items}
        renderActions={(row) => (
          <div className="actions-group">
            <button className="outline-btn" onClick={() => handleOpen(row)}>
              Edit
            </button>
            <button className="outline-btn" onClick={() => handleDelete(row)}>
              Delete
            </button>
          </div>
        )}
      />

      <Modal
        title={editingId ? 'Edit Item' : 'Add Item'}
        isOpen={isModalOpen}
        onClose={handleClose}
        footer={
          <>
            <button className="outline-btn" type="button" onClick={handleClose}>
              Cancel
            </button>
            <button className="primary-btn" type="submit" form="item-form">
              {editingId ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <form id="item-form" className="form-grid two-column" onSubmit={handleSubmit}>
          <div>
            <label className="form-label" htmlFor="item-code">
              Code
            </label>
            <input
              id="item-code"
              className="input-field"
              value={form.code}
              onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
              readOnly={!editingId}
              required
            />
            {errors.code && <p className="field-error">{errors.code}</p>}
          </div>
          <div>
            <label className="form-label" htmlFor="item-name">
              Name
            </label>
            <input
              id="item-name"
              className="input-field"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
            {errors.name && <p className="field-error">{errors.name}</p>}
          </div>
          <div>
            <label className="form-label" htmlFor="item-unit">
              Unit
            </label>
            <input
              id="item-unit"
              className="input-field"
              value={form.unit}
              onChange={(e) => setForm((prev) => ({ ...prev, unit: e.target.value }))}
              required
            />
            {errors.unit && <p className="field-error">{errors.unit}</p>}
          </div>
          <div>
            <label className="form-label" htmlFor="item-reorder">
              Reorder Level
            </label>
            <input
              id="item-reorder"
              className="input-field"
              type="number"
              min="0"
              value={form.reorder_level}
              onChange={(e) => setForm((prev) => ({ ...prev, reorder_level: e.target.value }))}
            />
            {errors.reorder_level && <p className="field-error">{errors.reorder_level}</p>}
          </div>
          <div className="full-width">
            <label className="form-label" htmlFor="item-description">
              Description
            </label>
            <textarea
              id="item-description"
              className="input-field"
              rows="3"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}


