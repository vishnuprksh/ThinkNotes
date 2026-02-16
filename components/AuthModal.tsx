import React, { useState } from 'react';
import { authService } from '../services/auth';
import { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  message?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onLoginSuccess, message }) => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-brand-surface dark:bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-brand-lightGrey dark:border-zinc-800">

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

        <div className="flex bg-brand-bg dark:bg-zinc-950 p-1.5 border-b border-brand-lightGrey dark:border-zinc-800">
          <button
            onClick={() => setIsLogin(true)}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all ${isLogin
                ? 'bg-brand-surface dark:bg-zinc-900 text-brand-teal dark:text-white shadow-sm ring-1 ring-black/5 dark:ring-white/10'
                : 'text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300'
              }`}
          >
            Log In
          </button>
          <button
            onClick={() => setIsLogin(false)}
            className={`flex-1 py-2.5 text-sm font-semibold rounded-xl transition-all ${!isLogin
                ? 'bg-brand-surface dark:bg-zinc-900 text-brand-teal dark:text-white shadow-sm ring-1 ring-black/5 dark:ring-white/10'
                : 'text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300'
              }`}
          >
            Sign Up
          </button>
        </div>

        <div className="p-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-brand-teal dark:text-white mb-2">
              {isLogin ? 'Welcome back' : 'Create account'}
            </h2>
            <p className="text-brand-grey dark:text-zinc-400 text-sm">
              {isLogin ? 'Enter your details to access your sessions.' : 'Sign up to save your research progress.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <div>
                <label className="block text-xs font-bold text-brand-grey dark:text-zinc-500 uppercase tracking-wider mb-1.5 ml-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-brand-bg dark:bg-zinc-950 border border-brand-lightGrey dark:border-zinc-800 focus:border-brand-teal dark:focus:border-zinc-600 focus:ring-1 focus:ring-brand-teal dark:focus:ring-zinc-600 outline-none transition-all dark:text-white text-sm"
                  placeholder="John Doe"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-brand-grey dark:text-zinc-500 uppercase tracking-wider mb-1.5 ml-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl bg-brand-bg dark:bg-zinc-950 border border-brand-lightGrey dark:border-zinc-800 focus:border-brand-teal dark:focus:border-zinc-600 focus:ring-1 focus:ring-brand-teal dark:focus:ring-zinc-600 outline-none transition-all dark:text-white text-sm"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-brand-grey dark:text-zinc-500 uppercase tracking-wider mb-1.5 ml-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-xl bg-brand-bg dark:bg-zinc-950 border border-brand-lightGrey dark:border-zinc-800 focus:border-brand-teal dark:focus:border-zinc-600 focus:ring-1 focus:ring-brand-teal dark:focus:ring-zinc-600 outline-none transition-all dark:text-white text-sm"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-brand-coral/10 text-brand-coral text-sm font-medium border border-brand-coral/20">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-brand-teal hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 rounded-xl font-bold shadow-lg shadow-black/5 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex justify-center items-center gap-2 mt-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : (
                <>
                  {isLogin ? 'Log In' : 'Create Account'}
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </>
              )}
            </button>
          </form>
        </div>

        <div className="p-6 border-t border-brand-lightGrey dark:border-zinc-800 text-center bg-brand-bg dark:bg-zinc-950/50">
          <button onClick={onClose} className="text-sm font-medium text-brand-grey hover:text-brand-teal dark:text-zinc-500 dark:hover:text-zinc-300 transition-colors">
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
};
