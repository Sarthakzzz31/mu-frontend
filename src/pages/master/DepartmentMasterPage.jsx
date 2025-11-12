import { useState, useEffect } from 'react';
import * as storage from '../../api/apiClient';
import { useStorageCollection } from '../../hooks/useStorageCollection';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../context/AuthContext';
import { logAudit } from '../../utils/audit';
import { generateDepartmentCode } from '../../utils/codeGenerator';

const defaultForm = {
  code: '',
  name: '',
  contact_person: '',
};

export default function DepartmentMasterPage() {
  const { data: departments, refresh } = useStorageCollection('departments');
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);

  // Auto-generate code when opening modal for new department
  useEffect(() => {
    if (isModalOpen && !editingId) {
      generateDepartmentCode(departments || []).then((code) => {
        setForm((prev) => ({ ...prev, code }));
      });
    }
  }, [isModalOpen, editingId, departments]);

  const openModal = (department) => {
    if (department) {
      setForm({
        code: department.code,
        name: department.name,
        contact_person: department.contact_person,
      });
      setEditingId(department.id);
    } else {
      setForm(defaultForm);
      setEditingId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(defaultForm);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      contact_person: form.contact_person.trim(),
    };
    if (editingId) {
      await storage.update('departments', editingId, payload);
      await logAudit({
        user,
        action: 'update',
        module: 'departments',
        targetId: editingId,
        details: `Updated department ${payload.code}`,
      });
    } else {
      const created = await storage.create('departments', payload);
      await logAudit({
        user,
        action: 'create',
        module: 'departments',
        targetId: created.id,
        details: `Created department ${payload.code}`,
      });
    }
    await refresh();
    closeModal();
  };

  const handleDelete = async (department) => {
    if (!window.confirm(`Delete department ${department.name}?`)) return;
    await storage.remove('departments', department.id);
    await logAudit({
      user,
      action: 'delete',
      module: 'departments',
      targetId: department.id,
      details: `Deleted department ${department.code}`,
    });
    await refresh();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Department Master</h2>
          <p className="muted">Manage consuming departments and contacts.</p>
        </div>
        <button className="primary-btn" onClick={() => openModal()}>
          Add Department
        </button>
      </div>
      <DataTable
        columns={[
          { key: 'code', header: 'Code' },
          { key: 'name', header: 'Name' },
          { key: 'contact_person', header: 'Contact Person' },
        ]}
        data={departments}
        renderActions={(row) => (
          <div className="actions-group">
            <button className="outline-btn" onClick={() => openModal(row)}>
              Edit
            </button>
            <button className="outline-btn" onClick={() => handleDelete(row)}>
              Delete
            </button>
          </div>
        )}
      />
      <Modal
        title={editingId ? 'Edit Department' : 'Add Department'}
        isOpen={isModalOpen}
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="outline-btn" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" form="department-form">
              {editingId ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <form id="department-form" className="form-grid two-column" onSubmit={handleSubmit}>
          <div>
            <label className="form-label" htmlFor="dept-code">
              Code
            </label>
            <input
              id="dept-code"
              className="input-field"
              value={form.code}
              onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))}
              readOnly={!editingId}
              required
            />
          </div>
          <div>
            <label className="form-label" htmlFor="dept-name">
              Name
            </label>
            <input
              id="dept-name"
              className="input-field"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              required
            />
          </div>
          <div className="full-width">
            <label className="form-label" htmlFor="dept-contact">
              Contact Person
            </label>
            <input
              id="dept-contact"
              className="input-field"
              value={form.contact_person}
              onChange={(event) => setForm((prev) => ({ ...prev, contact_person: event.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}


