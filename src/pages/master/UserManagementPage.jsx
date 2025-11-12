import { useMemo, useState } from 'react';
import * as storage from '../../api/apiClient';
import { useStorageCollection } from '../../hooks/useStorageCollection';
import { Modal } from '../../components/Modal';
import { DataTable } from '../../components/DataTable';
import { useAuth } from '../../context/AuthContext';
import { logAudit } from '../../utils/audit';
import { ROLES } from '../../utils/constants';

const defaultForm = {
  name: '',
  email: '',
  password: '',
  role: 'user',
};

export default function UserManagementPage() {
  const { data: users, refresh } = useStorageCollection('users');
  const { user: currentUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});

  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => a.name.localeCompare(b.name)),
    [users]
  );

  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="card">
        <h2>Restricted</h2>
        <p className="muted">User management is available to administrators only.</p>
      </div>
    );
  }

  const openModal = (user) => {
    if (user) {
      setForm({
        name: user.name,
        email: user.email,
        password: user.password,
        role: user.role,
      });
      setEditingId(user.id);
    } else {
      setForm(defaultForm);
      setEditingId(null);
    }
    setErrors({});
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setForm(defaultForm);
    setEditingId(null);
    setErrors({});
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = 'Name is required';
    if (!form.email.trim()) nextErrors.email = 'Email is required';
    if (!editingId && !form.password.trim()) nextErrors.password = 'Password is required for new users';
    if (!ROLES.includes(form.role)) nextErrors.role = 'Role is invalid';
    const emailTaken = users.some((record) => record.email.toLowerCase() === form.email.toLowerCase() && record.id !== editingId);
    if (emailTaken) nextErrors.email = 'Email already exists';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password.trim() || (editingId ? undefined : ''),
      role: form.role,
    };
    if (!editingId && !payload.password) {
      payload.password = 'changeme';
    }

    if (editingId) {
      if (!payload.password) {
        delete payload.password;
      }
      await storage.update('users', editingId, payload);
      await logAudit({ user: currentUser, action: 'update', module: 'users', targetId: editingId, details: `Updated user ${payload.email}` });
    } else {
      const created = await storage.create('users', payload);
      await logAudit({ user: currentUser, action: 'create', module: 'users', targetId: created.id, details: `Created user ${payload.email}` });
    }
    await refresh();
    closeModal();
  };

  const handleDelete = async (user) => {
    if (user.id === currentUser.id) {
      window.alert('You cannot delete your own account while signed in.');
      return;
    }
    if (!window.confirm(`Delete user ${user.email}?`)) return;
    await storage.remove('users', user.id);
    await logAudit({ user: currentUser, action: 'delete', module: 'users', targetId: user.id, details: `Deleted user ${user.email}` });
    await refresh();
  };

  return (
    <div className="page-grid">
      <div className="section-header">
        <div>
          <h2>User Management</h2>
          <p className="muted">Control access for admin and staff roles.</p>
        </div>
        <button className="primary-btn" onClick={() => openModal()}>
          Invite User
        </button>
      </div>
      <DataTable
        columns={[
          { key: 'name', header: 'Name' },
          { key: 'email', header: 'Email' },
          { key: 'role', header: 'Role', render: (row) => <span className="tag">{row.role}</span> },
        ]}
        data={sortedUsers}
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
        title={editingId ? 'Edit User' : 'Invite User'}
        isOpen={isModalOpen}
        onClose={closeModal}
        footer={
          <>
            <button type="button" className="outline-btn" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" form="user-form">
              {editingId ? 'Update' : 'Create'}
            </button>
          </>
        }
      >
        <form id="user-form" className="form-grid two-column" onSubmit={handleSubmit}>
          <div>
            <label className="form-label" htmlFor="user-name">
              Name
            </label>
            <input
              id="user-name"
              className="input-field"
              value={form.name}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
              required
            />
            {errors.name && <p className="field-error">{errors.name}</p>}
          </div>
          <div>
            <label className="form-label" htmlFor="user-email">
              Email
            </label>
            <input
              id="user-email"
              type="email"
              className="input-field"
              value={form.email}
              onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
              required
            />
            {errors.email && <p className="field-error">{errors.email}</p>}
          </div>
          <div>
            <label className="form-label" htmlFor="user-role">
              Role
            </label>
            <select
              id="user-role"
              className="input-field"
              value={form.role}
              onChange={(event) => setForm((prev) => ({ ...prev, role: event.target.value }))}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            {errors.role && <p className="field-error">{errors.role}</p>}
          </div>
          <div>
            <label className="form-label" htmlFor="user-password">
              Password
            </label>
            <input
              id="user-password"
              type="password"
              className="input-field"
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder={editingId ? 'Leave blank to keep current password' : ''}
            />
            {errors.password && <p className="field-error">{errors.password}</p>}
          </div>
        </form>
      </Modal>
    </div>
  );
}


