import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Provider } from '@supabase/supabase-js';

interface AuthFormProps {
  mode?: 'login' | 'register';
}

export default function AuthForm({ mode = 'login' }: AuthFormProps) {
  const [isLogin, setIsLogin] = useState(mode === 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSocialLogin = async (provider: Provider) => {
    setSocialLoading(provider);
    setError('');
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/account/login`,
        },
      });
      if (authError) throw authError;
    } catch (err: any) {
      setError(err.message || `Failed to sign in with ${provider}`);
      setSocialLoading('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (isLogin) {
        const { data, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (authError) throw authError;

        const session = data.session;
        document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
        document.cookie = `sb-refresh-token=${session.refresh_token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;

        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .single();

        window.location.href = profile?.role === 'admin' ? '/admin' : '/account';
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: `${window.location.origin}/account/login`,
          },
        });
        if (authError) throw authError;

        if (data.user && phone) {
          await supabase.from('profiles').update({ phone }).eq('id', data.user.id);
        }

        setSuccess('✨ Registration successful! Please check your email to verify your account before logging in.');
        setEmail(''); setPassword(''); setFullName(''); setPhone('');
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-8">
        <button
          onClick={() => { setIsLogin(true); setError(''); setSuccess(''); }}
          className={`flex-1 py-3 text-sm font-semibold tracking-widest uppercase transition-colors ${
            isLogin ? 'text-brand-forest border-b-2 border-brand-gold' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          Sign In
        </button>
        <button
          onClick={() => { setIsLogin(false); setError(''); setSuccess(''); }}
          className={`flex-1 py-3 text-sm font-semibold tracking-widest uppercase transition-colors ${
            !isLogin ? 'text-brand-forest border-b-2 border-brand-gold' : 'text-gray-400 hover:text-gray-600'
          }`}
        >
          Create Account
        </button>
      </div>

      {/* Social Login Buttons */}
      <div className="space-y-3 mb-8">
        <button
          onClick={() => handleSocialLogin('google')}
          disabled={!!socialLoading}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 border border-gray-300 bg-white hover:bg-gray-50 transition-colors text-sm font-medium text-gray-700 disabled:opacity-50"
        >
          {socialLoading === 'google' ? (
            <Spinner />
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
          )}
          Continue with Google
        </button>
        <button
          onClick={() => handleSocialLogin('facebook')}
          disabled={!!socialLoading}
          className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-[#1877F2] hover:bg-[#166FE5] transition-colors text-sm font-medium text-white disabled:opacity-50"
        >
          {socialLoading === 'facebook' ? (
            <Spinner />
          ) : (
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
            </svg>
          )}
          Continue with Facebook
        </button>
      </div>

      {/* Divider */}
      <div className="relative mb-8">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200"></div>
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-4 text-xs text-gray-400 uppercase tracking-widest">or continue with email</span>
        </div>
      </div>

      {/* Error/Success Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-sm animate-fadeIn">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            {error}
          </div>
        </div>
      )}
      {success && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 text-green-700 text-sm rounded-sm animate-fadeIn">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            {success}
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {!isLogin && (
          <>
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">Full Name</label>
              <input id="auth-fullname" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors"
                placeholder="Enter your full name" required={!isLogin} />
            </div>
            <div>
              <label htmlFor="auth-phone" className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">Phone Number</label>
              <input id="auth-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors"
                placeholder="+880 1XXX XXXXXX" />
            </div>
          </>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">Email Address</label>
          <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors"
            placeholder="you@example.com" required />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">Password</label>
          <input id="auth-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors"
            placeholder={isLogin ? 'Enter your password' : 'Create a strong password (min. 6 chars)'}
            minLength={6} required />
        </div>

        {isLogin && (
          <div className="text-right">
            <a href="#" className="text-xs text-brand-forest hover:text-brand-gold transition-colors">Forgot Password?</a>
          </div>
        )}

        <button type="submit" disabled={loading}
          className="w-full bg-brand-forest text-white py-3.5 font-semibold tracking-widest uppercase text-sm hover:bg-brand-gold transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner />
              {isLogin ? 'Signing In...' : 'Creating Account...'}
            </span>
          ) : (
            isLogin ? 'Sign In' : 'Create Account'
          )}
        </button>
      </form>

      <p className="mt-8 text-center text-xs text-gray-400">
        {isLogin ? (
          <>Don't have an account?{' '}
            <button onClick={() => { setIsLogin(false); setError(''); setSuccess(''); }} className="text-brand-forest font-medium hover:text-brand-gold transition-colors">Create one</button>
          </>
        ) : (
          <>Already have an account?{' '}
            <button onClick={() => { setIsLogin(true); setError(''); setSuccess(''); }} className="text-brand-forest font-medium hover:text-brand-gold transition-colors">Sign in</button>
          </>
        )}
      </p>
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );
}
