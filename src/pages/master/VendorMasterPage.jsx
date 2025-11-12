import { useState, useEffect } from 'react';
import * as storage from '../../api/apiClient';
import { useStorageCollection } from '../../hooks/useStorageCollection';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../context/AuthContext';
import { logAudit } from '../../utils/audit';
import { generateVendorCode } from '../../utils/codeGenerator';

const emptyForm = {
  code: '',
  name: '',
  contact: '',
  address: '',
};

export default function VendorMasterPage() {
  const { data: vendors, refresh } = useStorageCollection('vendors');
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  // Auto-generate code when opening modal for new vendor
  useEffect(() => {
    if (isModalOpen && !editingId) {
      generateVendorCode(vendors || []).then((code) => {
        setForm((prev) => ({ ...prev, code }));
      });
    }
  }, [isModalOpen, editingId, vendors]);

  const openModal = (vendor) => {
    if (vendor) {
      setForm({
        code: vendor.code,
        name: vendor.name,
        contact: vendor.contact,
        address: vendor.address,
      });
      setEditingId(vendor.id);
    } else {
      setForm(emptyForm);
      setEditingId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      contact: form.contact.trim(),
      address: form.address.trim(),
    };
    if (editingId) {
      await storage.update('vendors', editingId, payload);
      await logAudit({ user, action: 'update', module: 'vendors', targetId: editingId, details: `Updated vendor ${payload.code}` });
    } else {
      const created = await storage.create('vendors', payload);
      await logAudit({ user, action: 'create', module: 'vendors', targetId: created.id, details: `Created vendor ${payload.code}` });
    }
    await refresh();
    closeModal();
  };

  const handleDelete = async (vendor) => {
    if (!window.confirm(`Delete vendor ${vendor.name}?`)) return;
    await storage.remove('vendors', vendor.id);
    await logAudit({ user, action: 'delete', module: 'vendors', targetId: vendor.id, details: `Deleted vendor ${vendor.code}` });
    await refresh();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>Vendor Master</h2>
          <p className="muted">Maintain supplier list and contact details.</p>
        </div>
        <button className="primary-btn" onClick={() => openModal()}>
          Add Vendor
        </button>
      </div>
      <DataTable
        columns={[
          { key: 'code', header: 'Code' },
          { key: 'name', header: 'Name' },
          { key: 'contact', header: 'Contact' },
          { key: 'address', header: 'Address' },
        ]}
        data={vendors}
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
        title={editingId ? 'Edit Vendor' : 'Add Vendor'}
        isOpen={isModalOpen}
        onClose={closeModal}
        footer={
          <>
            <button className="outline-btn" type="button" onClick={closeModal}>
              Cancel
            </button>
            <button className="primary-btn" type="submit" form="vendor-form">
              {editingId ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <form id="vendor-form" className="form-grid two-column" onSubmit={handleSubmit}>
          <div>
            <label className="form-label" htmlFor="vendor-code">
              Code
            </label>
            <input
              id="vendor-code"
              className="input-field"
              value={form.code}
              onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value }))}
              readOnly={!editingId}
              required
            />
          </div>
          <div>
            <label className="form-label" htmlFor="vendor-name">
              Name
            </label>
            <input
              id="vendor-name"
              className="input-field"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="form-label" htmlFor="vendor-contact">
              Contact
            </label>
            <input
              id="vendor-contact"
              className="input-field"
              value={form.contact}
              onChange={(e) => setForm((prev) => ({ ...prev, contact: e.target.value }))}
            />
          </div>
          <div className="full-width">
            <label className="form-label" htmlFor="vendor-address">
              Address
            </label>
            <textarea
              id="vendor-address"
              className="input-field"
              rows="3"
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}


