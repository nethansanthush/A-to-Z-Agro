import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, AlertCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../contexts/AppContext';

export function AdminLoginPage() {
  const { user, refreshAuth } = useApp();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('admin@atozagro.lk');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user?.role === 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-[#143d27] mx-auto" />
        <h1 className="text-2xl font-bold text-[#0f2e1d]">Already Signed In as Administrator</h1>
        <button
          type="button"
          onClick={() => navigate('/admin')}
          className="px-6 py-2.5 rounded-xl bg-[#143d27] text-white font-semibold text-sm"
        >
          Open Admin Dashboard
        </button>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ user: { role: string } }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      await refreshAuth();
      if (res.user.role !== 'admin') {
        setError('This account does not have administrator privileges.');
        return;
      }
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12">
      <div className="bg-white rounded-3xl border border-[#dce6dc] shadow-md max-w-md w-full p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#0f2e1d]">Administrator Login</h1>
          <p className="text-xs text-[#55695c]">
            Protected A to Z Agro management portal. Server-side session authentication.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">
              Administrator Email or Phone
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-xl border border-[#cfdcd0] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#2d3e34] mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6d8074] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full rounded-xl border border-[#cfdcd0] pl-10 pr-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 text-red-700 p-3 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] disabled:opacity-50 text-white font-semibold text-sm"
          >
            {loading ? 'Signing in...' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
