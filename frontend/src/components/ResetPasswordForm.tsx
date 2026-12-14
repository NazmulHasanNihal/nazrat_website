import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { setAuthCookies } from '../lib/authCookies';

interface ResetPasswordFormProps {
  mode?: 'recovery' | 'change';
}

export default function ResetPasswordForm({ mode = 'recovery' }: ResetPasswordFormProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(mode === 'change');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (mode === 'change') {
      setReady(true);
      return;
    }

    let cancelled = false;
    async function initRecoverySession() {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        if (code) {
          const { data, error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) throw exchangeErr;
          if (data.session) {
            setAuthCookies(data.session.access_token, data.session.refresh_token);
          }
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (!cancelled && session) {
          setAuthCookies(session.access_token, session.refresh_token);
          setReady(true);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || 'Your reset link is invalid or expired. Please request a new one.');
        }
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') && session) {
        setAuthCookies(session.access_token, session.refresh_token);
        setReady(true);
      }
    });

    initRecoverySession();
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) throw updateErr;
      setSuccess(true);
      setPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err?.message || 'Unable to update password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="space-y-4 text-center py-2">
        <div className="p-4 bg-green-50 border border-green-200 text-green-700 text-sm rounded-sm">
          Your password has been updated successfully.
        </div>
        {mode === 'recovery' && (
          <a
            href="/account"
            className="inline-block w-full bg-brand-forest text-white py-3.5 font-semibold tracking-widest uppercase text-xs hover:bg-brand-gold transition-colors"
          >
            Continue to My Account
          </a>
        )}
      </div>
    );
  }

  if (!ready && !error) {
    return (
      <div className="text-center py-6 text-sm text-gray-500">
        Verifying your secure reset link...
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-sm">
          {error}
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
          New Password
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest"
          placeholder="Minimum 6 characters"
          minLength={6}
          required
        />
      </div>

      <div>
        <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
          Confirm New Password
        </label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest"
          placeholder="Re-enter password"
          minLength={6}
          required
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full sm:w-auto px-6 py-3 bg-brand-forest text-white text-xs font-semibold tracking-widest uppercase hover:bg-brand-gold transition-colors disabled:opacity-50"
      >
        {loading ? 'Updating...' : 'Update Password'}
      </button>
    </form>
  );
}
