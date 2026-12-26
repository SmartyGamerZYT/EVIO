import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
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
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verificationPending, setVerificationPending] = useState(false);
  const [forgotStep, setForgotStep] = useState<'none' | 'email' | 'otp'>('none');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');

  const enterApp = async (user: any, requestedRole?: 'driver' | 'hub') => {
    const isOwner = user.email?.trim().toLowerCase() === 'kshitijpawar33@gmail.com';
    const fallbackRole = isOwner ? 'supervisor' : (requestedRole || 'driver');
    let profile: UserProfile = {
      id: user.id,
      name: user.name || user.email || 'EVIO user',
      email: user.email || '',
      phone: '',
      role: fallbackRole,
      avatar: user.image || '',
      isVerified: Boolean(user.emailVerified),
      walletBalance: 0,
    };

    if (neonAuthClient) {
      try {
        const tokenRes = await neonAuthClient.token();
        const token = tokenRes.error ? null : tokenRes.data?.token || null;
        if (token) {
          const response = requestedRole
            ? await fetch('/api/profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                  role: requestedRole,
                  email: user.email || '',
                  name: user.name || user.email || 'EVIO user',
                  avatar: user.image || '',
                  isVerified: Boolean(user.emailVerified),
                }),
              })
            : await fetch('/api/profile', {
                headers: { Authorization: `Bearer ${token}` },
              });
          if (response.ok) {
            const data = await response.json();
            if (data?.profile) {
              profile = data.profile;
            } else if (!requestedRole) {
              const created = await fetch('/api/profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                  role: 'driver',
                  email: user.email || '',
                  name: user.name || user.email || 'EVIO user',
                  avatar: user.image || '',
                  isVerified: Boolean(user.emailVerified),
                }),
              });
              if (created.ok) {
                const createdData = await created.json();
                if (createdData?.profile) profile = createdData.profile;
              }
            }
          }
        }
      } catch (err) {
        console.warn('Could not sync profile with database:', err);
      }
    }

    loginUser(profile);
  };

  const submitCredentials = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!neonAuthClient) { setError('Authentication is not configured.'); return; }
    if (mode === 'signup' && !acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to register.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        const result = await neonAuthClient.signUp.email({ email: email.trim(), password, name: name.trim() });
        if (result.error) throw new Error(result.error.message || 'Could not create account.');
        const session = await neonAuthClient.getSession();
        if (session.data?.user?.emailVerified) await enterApp(session.data.user, selectedRole);
        else { setVerificationPending(true); setNotice('Enter the verification code sent to your email.'); }
      } else {
        const result = await neonAuthClient.signIn.email({ email: email.trim(), password });
        if (result.error) throw new Error(result.error.message || 'Email or password was not accepted.');
        const session = await neonAuthClient.getSession();
        if (!session.data?.user) throw new Error('Sign-in completed but no session was returned. Please try again.');
        await enterApp(session.data.user);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed.'); }
    finally { setLoading(false); }
  };

  const verifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!neonAuthClient) return;
    setError(''); setNotice(''); setLoading(true);
    try {
      const otp = (neonAuthClient as any).emailOtp;
      if (!otp?.verifyEmail) throw new Error('Email code verification is unavailable in this client.');
      const result = await otp.verifyEmail({ email: email.trim(), otp: code.trim() });
      if (result.error) throw new Error(result.error.message || 'Invalid verification code.');
      let session = await neonAuthClient.getSession();
      if (!session.data?.user) {
        const signedIn = await neonAuthClient.signIn.email({ email: email.trim(), password });
        if (signedIn.error) throw new Error(signedIn.error.message || 'Please sign in.');
        session = await neonAuthClient.getSession();
      }
      if (session.data?.user) await enterApp(session.data.user, selectedRole);
      else { setVerificationPending(false); setMode('signin'); setNotice('Email verified. Please log in.'); }
    } catch (err) { setError(err instanceof Error ? err.message : 'Verification failed.'); }
    finally { setLoading(false); }
  };

  const resendCode = async () => {
    if (!neonAuthClient) return;
    setError(''); setNotice(''); setLoading(true);
    try {
      const otp = (neonAuthClient as any).emailOtp;
      if (!otp?.sendVerificationOtp) throw new Error('Email code resend is unavailable in this client.');
      const result = await otp.sendVerificationOtp({ email: email.trim(), type: 'email-verification' });
      if (result.error) throw new Error(result.error.message || 'Could not resend code.');
      setNotice('A new code was sent to your email.'); setCode('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not resend code.'); }
    finally { setLoading(false); }
  };

  const requestPasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!neonAuthClient) { setError('Authentication is not configured.'); return; }
    setError(''); setNotice(''); setLoading(true);
    try {
      const otp = (neonAuthClient as any).emailOtp;
      if (otp?.sendVerificationOtp) {
        const result = await otp.sendVerificationOtp({ email: email.trim(), type: 'forget-password' });
        if (result.error) throw new Error(result.error.message || 'Could not send reset code.');
        setForgotStep('otp');
        setCode('');
        setNotice('Enter the password reset code sent to your email.');
      } else if ((neonAuthClient as any).requestPasswordReset) {
        const result = await (neonAuthClient as any).requestPasswordReset({ email: email.trim(), redirectTo: window.location.origin });
        if (result?.error) throw new Error(result.error.message || 'Could not send reset email.');
        setNotice('Password reset instructions sent to your email.');
        setForgotStep('none');
      } else {
        throw new Error('Password reset is unavailable in this auth client.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset code.');
    } finally {
      setLoading(false);
    }
  };

  const confirmPasswordReset = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!neonAuthClient) return;
    setError(''); setNotice(''); setLoading(true);
    try {
      const otp = (neonAuthClient as any).emailOtp;
      if (!otp?.resetPassword) throw new Error('Password reset verification is unavailable.');
      const result = await otp.resetPassword({ email: email.trim(), otp: code.trim(), password: newPassword });
      if (result.error) throw new Error(result.error.message || 'Invalid code or password.');
      setForgotStep('none');
      setMode('signin');
      setPassword('');
      setNewPassword('');
      setCode('');
      setNotice('Password updated successfully. Please log in with your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  const signInGoogle = async () => {
    setError('');
    if (!neonAuthClient) { setError('Authentication is not configured.'); return; }
    if (mode === 'signup' && !acceptedTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signup') {
        localStorage.setItem('evio_pending_role', selectedRole);
      } else {
        localStorage.removeItem('evio_pending_role');
      }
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

  const headingTitle = verificationPending
    ? 'Verify your email'
    : forgotStep !== 'none'
      ? 'Reset your password'
      : mode === 'signin'
        ? 'Welcome to EVIO'
        : 'Create your account';

  const headingSubtitle = verificationPending
    ? email
    : forgotStep === 'email'
      ? 'Enter your email address to receive a reset code.'
      : forgotStep === 'otp'
        ? `Enter the code sent to ${email} and choose a new password.`
        : mode === 'signin'
          ? 'Sign in to discover EV charging near you.'
          : 'Join EVIO to find and manage charging.';

  return (
    <div className="auth-page min-h-screen bg-[#F4F1EA] flex flex-col justify-between px-4 py-8">
      <main className="flex-1 flex items-center justify-center">
        <section className="auth-card w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 sm:p-9">
          <div className="mb-4 flex justify-end"><ThemeToggle /></div>
          {onBack && <button type="button" onClick={onBack} className="mb-5 text-sm font-medium text-sky-700 hover:underline">← Back to EVIO</button>}
          <img src="/icons/evio.svg" alt="EVIO" className="mb-7 h-12 w-12 rounded-2xl" />
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{headingTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">{headingSubtitle}</p>
          {notice && <p role="status" className="mt-3 text-sm text-[#658223]">{notice}</p>}

          {error && <div role="alert" className="mt-5 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />{error}</div>}

          {verificationPending ? (
            <form onSubmit={verifyCode} className="mt-6 space-y-4">
              <label className="block text-sm font-medium">Verification code<input required autoFocus autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[.3em]" /></label>
              <button disabled={loading || !code} className="w-full rounded-xl bg-[#1C1917] py-3 font-semibold text-white disabled:opacity-60">Verify email</button>
              <div className="flex justify-between text-sm"><button type="button" disabled={loading} onClick={resendCode} className="underline">Resend code</button><button type="button" onClick={() => { setVerificationPending(false); setMode('signin'); setError(''); setNotice(''); }} className="underline">Back to login</button></div>
            </form>
          ) : forgotStep === 'email' ? (
            <form onSubmit={requestPasswordReset} className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-slate-700">Email<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /></label>
              <button disabled={loading || !email.trim()} className="w-full rounded-xl bg-[#1C1917] py-3.5 font-semibold text-white disabled:opacity-60">{loading ? 'Sending code…' : 'Send reset code'}</button>
              <button type="button" onClick={() => { setForgotStep('none'); setError(''); setNotice(''); }} className="w-full text-center text-sm underline text-slate-600">Back to login</button>
            </form>
          ) : forgotStep === 'otp' ? (
            <form onSubmit={confirmPasswordReset} className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-slate-700">Reset code<input required autoFocus autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[.3em]" /></label>
              <label className="block text-sm font-medium text-slate-700">New password<input required minLength={8} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /></label>
              <button disabled={loading || !code || newPassword.length < 8} className="w-full rounded-xl bg-[#1C1917] py-3.5 font-semibold text-white disabled:opacity-60">{loading ? 'Updating…' : 'Reset password'}</button>
              <button type="button" onClick={() => { setForgotStep('none'); setError(''); setNotice(''); }} className="w-full text-center text-sm underline text-slate-600">Back to login</button>
            </form>
          ) : (
            <>
              <form onSubmit={submitCredentials} className="mt-6 space-y-4">
                {mode === 'signup' && (
                  <>
                    <label className="block text-sm font-medium text-slate-700">Name<input required maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /></label>
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium text-slate-700">I’m joining as</legend>
                      <div className="grid grid-cols-2 gap-3">
                        <button type="button" onClick={() => setSelectedRole('driver')} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${selectedRole === 'driver' ? 'border-[#1C1917] bg-[#A3E635] text-[#1C1917]' : 'border-slate-300'}`}>EV Driver</button>
                        <button type="button" onClick={() => setSelectedRole('hub')} className={`rounded-xl border px-4 py-3 text-sm font-semibold ${selectedRole === 'hub' ? 'border-[#1C1917] bg-[#A3E635] text-[#1C1917]' : 'border-slate-300'}`}>Hub Host</button>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">Admin access is restricted to approved accounts.</p>
                    </fieldset>
                  </>
                )}
                <label className="block text-sm font-medium text-slate-700">Email<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" /></label>
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-password-input" className="block text-sm font-medium text-slate-700">Password</label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => { setForgotStep('email'); setError(''); setNotice(''); }}
                        className="text-xs font-semibold text-sky-700 hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative mt-1.5">
                    <input id="auth-password-input" required minLength={8} type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-4 py-3 pr-12 outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100" />
                    <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-3 text-slate-500">{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
                  </div>
                </div>
                {mode === 'signup' && (
                  <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={e => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#1C1917]"
                    />
                    <span>
                      I agree to the{' '}
                      <a href="/?page=terms" target="_blank" rel="noreferrer" className="font-semibold underline text-slate-900">Terms &amp; Conditions</a>
                      {' '}and{' '}
                      <a href="/?page=privacy" target="_blank" rel="noreferrer" className="font-semibold underline text-slate-900">Privacy Policy</a>.
                    </span>
                  </label>
                )}
                <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-3.5 font-semibold text-white hover:bg-sky-700 disabled:opacity-60">{loading ? 'Please wait…' : mode === 'signin' ? 'Log in' : 'Create account'} {!loading && <ArrowRight className="h-4 w-4" />}</button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />OR<span className="h-px flex-1 bg-slate-200" /></div>
              <button type="button" onClick={signInGoogle} disabled={loading} className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 py-3.5 font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"><span className="font-bold text-lg text-blue-600">G</span>Continue with Google</button>
              <p className="mt-6 text-center text-sm text-slate-600">{mode === 'signin' ? 'New to EVIO?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setNotice(''); }} className="font-semibold text-sky-700 underline underline-offset-2">{mode === 'signin' ? 'Join for free' : 'Log in'}</button></p>
            </>
          )}
        </section>
      </main>
      <footer className="mt-8 text-center text-xs text-slate-600">
        <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <a href="/?page=about" className="hover:underline">About us</a>
          <a href="/?page=terms" className="hover:underline">Terms &amp; Conditions</a>
          <a href="/?page=privacy" className="hover:underline">Privacy Policy</a>
          <a href="/?page=contact" className="hover:underline">Contact us</a>
        </nav>
      </footer>
    </div>
  );
};
