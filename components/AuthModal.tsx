import React, { useState } from 'react';
import { authService } from '../services/auth';
import { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  message?: string;
  required?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLoginSuccess, message, required = false }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let user;
      if (isLogin) {
        user = await authService.login(email, password);
      } else {
        if (!name) throw new Error("Name is required");
        user = await authService.signup(name, email, password);
      }
      onLoginSuccess(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-bg via-brand-surface to-brand-lightGrey dark:from-zinc-950 dark:via-zinc-900 dark:to-zinc-800 flex items-center justify-center p-4">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5 dark:opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='2'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }} />
      </div>

      <div className="relative w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-6">
            <img src="/icon.svg" alt="ThinkNotes" className="w-10 h-10 rounded-xl shadow-lg" />
            <h1 className="text-2xl font-bold text-brand-teal dark:text-white">ThinkNotes</h1>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-primary/10 dark:bg-indigo-500/20 text-brand-primary dark:text-indigo-400 text-sm font-medium mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            AI-Powered Research Workspace
          </div>
        </div>

        {/* Auth Card */}
        <div className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl border border-brand-lightGrey/50 dark:border-zinc-800/50 overflow-hidden">
          {message && (
            <div className="bg-brand-teal/5 dark:bg-zinc-800/50 p-4 text-center border-b border-brand-lightGrey dark:border-zinc-800">
              <p className="text-sm font-medium text-brand-teal dark:text-zinc-300 flex items-center justify-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-brand-sky" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                {message}
              </p>
            </div>
          )}

          {/* Tab Switcher */}
          <div className="flex bg-brand-bg/50 dark:bg-zinc-950/50 p-2 mx-6 mt-6 rounded-2xl border border-brand-lightGrey/30 dark:border-zinc-800/30">
            <button
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-3 text-sm font-semibold rounded-xl transition-all duration-200 ${
                isLogin
                  ? 'bg-white dark:bg-zinc-800 text-brand-teal dark:text-white shadow-sm ring-1 ring-brand-teal/20 dark:ring-zinc-700/50'
                  : 'text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300'
              }`}
            >
              Log In
            </button>
            <button
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-3 text-sm font-semibold rounded-xl transition-all duration-200 ${
                !isLogin
                  ? 'bg-white dark:bg-zinc-800 text-brand-teal dark:text-white shadow-sm ring-1 ring-brand-teal/20 dark:ring-zinc-700/50'
                  : 'text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Form */}
          <div className="p-8">
            <div className="mb-8 text-center">
              <h2 className="text-2xl font-bold text-brand-teal dark:text-white mb-2">
                {isLogin ? 'Welcome back' : 'Join ThinkNotes'}
              </h2>
              <p className="text-brand-grey dark:text-zinc-400 text-sm leading-relaxed">
                {isLogin
                  ? 'Sign in to continue your research journey'
                  : 'Create your account to start organizing knowledge'
                }
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {!isLogin && (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-brand-teal dark:text-zinc-300">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-brand-bg dark:bg-zinc-950 border-2 border-transparent focus:border-brand-teal dark:focus:border-zinc-600 focus:ring-0 outline-none transition-all dark:text-white text-sm placeholder:text-brand-grey/60 dark:placeholder:text-zinc-500"
                    placeholder="Enter your full name"
                  />
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-brand-teal dark:text-zinc-300">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-xl bg-brand-bg dark:bg-zinc-950 border-2 border-transparent focus:border-brand-teal dark:focus:border-zinc-600 focus:ring-0 outline-none transition-all dark:text-white text-sm placeholder:text-brand-grey/60 dark:placeholder:text-zinc-500"
                  placeholder="Enter your email"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-semibold text-brand-teal dark:text-zinc-300">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3 rounded-xl bg-brand-bg dark:bg-zinc-950 border-2 border-transparent focus:border-brand-teal dark:focus:border-zinc-600 focus:ring-0 outline-none transition-all dark:text-white text-sm placeholder:text-brand-grey/60 dark:placeholder:text-zinc-500"
                  placeholder="Enter your password"
                />
              </div>

              {error && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 text-sm font-medium border border-red-200 dark:border-red-800/30 flex items-start gap-3">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mt-0.5 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-gradient-to-r from-brand-teal to-brand-primary hover:from-brand-teal/90 hover:to-brand-primary/90 text-white rounded-xl font-bold shadow-lg shadow-brand-teal/25 hover:shadow-xl hover:shadow-brand-teal/30 transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed flex justify-center items-center gap-3 mt-8 group"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 group-hover:translate-x-1 transition-transform duration-200" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            {!required && (
              <div className="mt-8 text-center">
                <button
                  onClick={onClose}
                  className="text-sm font-medium text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300 transition-colors duration-200"
                >
                  Continue without account
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="text-center mt-8 text-xs text-brand-grey/60 dark:text-zinc-500">
          <p>Secure authentication powered by Firebase</p>
        </div>
      </div>
    </div>
  );
};
