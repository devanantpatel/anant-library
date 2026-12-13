import React, { useState } from 'react';
import { ArrowLeft, Mail, Lock, User, BookOpen } from 'lucide-react';

export default function AuthPage({ session, onNavigate }) {
  const { user, authLoading, authError, loginWithEmail, registerWithEmail, signInWithGoogle } =
    session;

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (user) {
    onNavigate(user.role === 'admin' ? '/admin' : '/dashboard');
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const profile =
        mode === 'login'
          ? await loginWithEmail({ email, password })
          : await registerWithEmail({ full_name: fullName, email, password });
      if (profile) {
        onNavigate(profile.role === 'admin' ? '/admin' : '/dashboard');
      }
    } catch {
      // handled by session.authError
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#f7f2ea] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl border border-amber-900/15 shadow-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Library
          </button>
          <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-bold text-sm">
            <BookOpen className="w-4 h-4" /> AnantLibrary
          </div>
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-bold">
            {mode === 'login' ? 'Welcome Back' : 'Create Reader Account'}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Sign in with Google or your Email &amp; Password to publish books &amp; sync shelves.
          </p>
        </div>

        {authError && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300 text-xs">
            {authError}
          </div>
        )}

        {/* Google OAuth Button */}
        <button
          type="button"
          onClick={signInWithGoogle}
          disabled={authLoading}
          className="w-full py-2.5 px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <span className="font-bold text-amber-600">G</span>
          <span>Continue with Google</span>
        </button>

        <div className="relative flex items-center justify-center text-[11px] text-zinc-400">
          <span className="px-2 bg-white dark:bg-zinc-900 z-10">or with email &amp; password</span>
          <div className="absolute inset-x-0 border-t border-zinc-200 dark:border-zinc-800" />
        </div>

        {/* Email + Password Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 opacity-45 absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Anant Patel"
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 opacity-45 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 opacity-45 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full pl-9 pr-3 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-bold shadow transition cursor-pointer disabled:opacity-50"
          >
            {authLoading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <div className="text-center text-xs text-zinc-500">
          {mode === 'login' ? (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('register')}
                className="text-amber-700 dark:text-amber-400 font-bold underline cursor-pointer"
              >
                Create Account
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-amber-700 dark:text-amber-400 font-bold underline cursor-pointer"
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}