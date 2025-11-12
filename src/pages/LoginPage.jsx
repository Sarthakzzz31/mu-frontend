import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { reset as resetStorage } from '../api/storage';
import './LoginPage.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: 'admin@edims.test', password: 'admin@123' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setResetMessage('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetSeed = () => {
    resetStorage();
    setResetMessage('Seed data restored. You can log in with admin@edims.test / admin@123');
  };

  return (
    <div className="login-screen">
      <div className="login-panel card">
        <h1>EDIMS</h1>
        <p className="muted">Exam Department Inventory Management System</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <label className="form-label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="input-field"
            value={form.email}
            onChange={handleChange}
            required
          />
          <label className="form-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className="input-field"
            value={form.password}
            onChange={handleChange}
            required
          />
          {error && <div className="feedback negative">{error}</div>}
          {resetMessage && <div className="feedback info">{resetMessage}</div>}
          <button className="primary-btn" type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <button className="developer-reset" type="button" onClick={handleResetSeed}>
          Developer: Reset Seed Data
        </button>
      </div>
    </div>
  );
}


