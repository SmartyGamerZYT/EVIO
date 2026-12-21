import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { neonAuthClient } from '../../services/neonAuth';
import { UserProfile } from '../../types';
import { ThemeToggle } from '../ThemeToggle';

export const AuthScreen: React.FC<{ initialMode?: 'signin' | 'signup'; onBack?: () => void }> = ({ initialMode = 'signin', onBack }) => {
  const { loginUser } = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [selectedRole, setSelectedRole] = useState<'driver' | 'hub'>('driver');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const enterApp = (user: any, role: 'driver' | 'hub' = 'driver') => {
    const profile: UserProfile = {
      id: user.id,
      name: user.name || user.email || 'EVIO user',
      email: user.email || '',
      phone: '',
      role,
      avatar: user.image || '',
      isVerified: Boolean(user.emailVerified),
      walletBalance: 0,
    };
    loginUser(profile);
  };

  const submitCredentials = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!neonAuthClient) { setError('Authentication is not configured.'); return; }
    setLoading(true);
    try {
      if (mode === 'signup') {
        const result = await neonAuthClient.signUp.email({ email: email.trim(), password, name: name.trim() });
        if (result.error) throw new Error(result.error.message || 'Could not create account.');
        const session = await neonAuthClient.getSession();
        if (session.data?.user) enterApp(session.data.user, selectedRole);
        else setError('Account created. Check your email to verify it, then sign in.');
      } else {
        const result = await neonAuthClient.signIn.email({ email: email.trim(), password });
        if (result.error) throw new Error(result.error.message || 'Email or password was not accepted.');
        const session = await neonAuthClient.getSession();
        if (!session.data?.user) throw new Error('Sign-in completed but no session was returned. Please try again.');
        enterApp(session.data.user);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed.'); }
    finally { setLoading(false); }
  };

  const signInGoogle = async () => {
    setError('');
    if (!neonAuthClient) { setError('Authentication is not configured.'); return; }
    setLoading(true);
    try {
      localStorage.setItem('evio_pending_role', mode === 'signup' ? selectedRole : 'driver');
      const result = await neonAuthClient.signIn.social({ provider: 'google', callbackURL: window.location.origin });
      if (result.error) throw new Error(result.error.message || 'Google sign-in failed.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed.';
      localStorage.removeItem('evio_pending_role');
      setError(/fetch|network|cors/i.test(message)
        ? 'Could not reach Neon Auth. Add this exact site origin, including https://, to Neon Auth trusted domains. Then confirm Google is enabled and its callback URL matches Google Cloud.'
        : message);
      setLoading(false);
    }
  };

  return (
    <main className="auth-page min-h-screen bg-[#F4F1EA] px-4 py-8 flex items-center justify-center">
      <section className="auth-card w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-9">
        <div className="mb-4 flex justify-end"><ThemeToggle /></div>
        {onBack && <button type="button" onClick={onBack} className="mb-5 text-sm font-medium text-sky-700 hover:underline">← Back to EVIO</button>}
        <div className="mb-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-600 text-white"><Zap className="h-6 w-6 fill-current" /></div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">{mode === 'signin' ? 'Welcome to EVIO' : 'Create your account'}</h1>
        <p className="mt-2 text-sm text-slate-600">{mode === 'signin' ? 'Sign in to discover EV charging near you.' : 'Join EVIO to find and manage charging.'}</p>

        {error && <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />{error}</div>}

        <form onSubmit={submitCredentials} className="mt-6 space-y-4">
          {mode === 'signup' && <>
            <label className="block text-sm font-medium text-slate-700">Name<input required maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /></label>
            <fieldset><legend className="mb-2 text-sm font-medium text-slate-700">I’m joining as</legend><div className="grid grid-cols-2 gap-3"><button type="button" onClick={() => setSelectedRole('driver')} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${selectedRole === 'driver' ? 'border-[#1C1917] bg-[#A3E635] text-[#1C1917]' : 'border-slate-300'}`}>EV Driver</button><button type="button" onClick={() => setSelectedRole('hub')} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${selectedRole === 'hub' ? 'border-[#1C1917] bg-[#A3E635] text-[#1C1917]' : 'border-slate-300'}`}>Hub Host</button></div><p className="mt-2 text-xs text-slate-500">Admin access is restricted to approved accounts.</p></fieldset>
          </>}
          <label className="block text-sm font-medium text-slate-700">Email<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /></label>
          <label className="block text-sm font-medium text-slate-700">Password<div className="relative mt-1.5"><input required minLength={8} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-3 text-slate-500">{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div></label>
          <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-3.5 font-semibold text-white hover:bg-sky-700 disabled:opacity-60">{loading ? 'Please wait…' : mode === 'signin' ? 'Log in' : 'Create account'} {!loading && <ArrowRight className="h-4 w-4" />}</button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />OR<span className="h-px flex-1 bg-slate-200" /></div>
        <button type="button" onClick={signInGoogle} disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 py-3.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"><span className="font-bold text-lg text-blue-600">G</span>Continue with Google</button>
        <p className="mt-6 text-center text-sm text-slate-600">{mode === 'signin' ? 'New to EVIO?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); }} className="font-semibold text-sky-700 underline underline-offset-2">{mode === 'signin' ? 'Join for free' : 'Log in'}</button></p>
      </section>
    </main>
  );
};
