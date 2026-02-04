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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-brand-surface dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-brand-lightGrey dark:border-slate-800">
        
        {message && (
            <div className="bg-brand-teal/10 dark:bg-indigo-900/40 p-3 text-center border-b border-brand-teal/20 dark:border-indigo-500/20">
                <p className="text-sm font-medium text-brand-teal dark:text-indigo-300 flex items-center justify-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                    </svg>
                    {message}
                </p>
            </div>
        )}

        <div className="flex bg-brand-bg dark:bg-slate-950 p-1">
          <button
            onClick={() => setIsLogin(true)}
            className={`flex-1 py-3 text-sm font-medium rounded-xl transition-all ${
              isLogin 
              ? 'bg-brand-surface dark:bg-slate-800 text-brand-teal dark:text-indigo-400 shadow-sm' 
              : 'text-brand-grey hover:text-brand-teal dark:text-slate-400'
            }`}
          >
            Log In
          </button>
          <button
            onClick={() => setIsLogin(false)}
            className={`flex-1 py-3 text-sm font-medium rounded-xl transition-all ${
              !isLogin 
              ? 'bg-brand-surface dark:bg-slate-800 text-brand-teal dark:text-indigo-400 shadow-sm' 
              : 'text-brand-grey hover:text-brand-teal dark:text-slate-400'
            }`}
          >
            Sign Up
          </button>
        </div>

        <div className="p-8">
          <h2 className="text-2xl font-bold text-brand-teal dark:text-slate-100 mb-2">
            {isLogin ? 'Welcome back' : 'Create account'}
          </h2>
          <p className="text-brand-grey dark:text-slate-400 mb-6 text-sm">
            {isLogin ? 'Enter your details to access your sessions.' : 'Sign up to save your research progress.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs font-medium text-brand-teal dark:text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg bg-brand-bg dark:bg-slate-800 border border-brand-lightGrey dark:border-slate-700 focus:ring-2 focus:ring-brand-teal dark:focus:ring-indigo-500 outline-none transition-all dark:text-white"
                  placeholder="John Doe"
                />
              </div>
            )}
            
            <div>
              <label className="block text-xs font-medium text-brand-teal dark:text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-2 rounded-lg bg-brand-bg dark:bg-slate-800 border border-brand-lightGrey dark:border-slate-700 focus:ring-2 focus:ring-brand-teal dark:focus:ring-indigo-500 outline-none transition-all dark:text-white"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-brand-teal dark:text-slate-300 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-2 rounded-lg bg-brand-bg dark:bg-slate-800 border border-brand-lightGrey dark:border-slate-700 focus:ring-2 focus:ring-brand-teal dark:focus:ring-indigo-500 outline-none transition-all dark:text-white"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-brand-coral dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-brand-teal hover:bg-brand-sky dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white rounded-lg font-medium shadow-lg shadow-brand-teal/30 dark:shadow-indigo-500/30 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex justify-center"
            >
              {loading ? (
                 <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                 isLogin ? 'Log In' : 'Create Account'
              )}
            </button>
          </form>
        </div>
        
        <div className="p-4 border-t border-brand-lightGrey dark:border-slate-800 text-center">
            <button onClick={onClose} className="text-sm text-brand-grey hover:text-brand-teal dark:text-slate-400 dark:hover:text-slate-300">
                Cancel
            </button>
        </div>
      </div>
    </div>
  );
};
