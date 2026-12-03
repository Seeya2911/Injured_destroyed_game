import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from './ui';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'signup';
  onClose: () => void;
}

export function AuthModal({ open, initialMode, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setInfoMessage(null);

    if (username.trim().length < 2) {
      setFormError('Please enter a username (at least 2 characters).');
      return;
    }
    if (mode === 'signup') {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
      if (!emailOk) {
        setFormError('Please enter a valid email address.');
        return;
      }
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    setInfoMessage('Accounts are coming soon. You can play as a guest.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Log in' : 'Create account'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#112230] border border-[#25475A] rounded-2xl p-6 shadow-[0_0_48px_rgba(61,242,166,0.16)] space-y-4 text-[#E8F1F5]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-[#FFB547] leading-none">
            {mode === 'login' ? 'WELCOME BACK' : 'CREATE ACCOUNT'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[#17303F] border border-[#25475A] text-[#7F9BAA] hover:text-[#E8F1F5] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Log in / Sign up segmented tabs */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0A1520] border border-[#25475A]">
          {(['login', 'signup'] as const).map((tab) => {
            const active = mode === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setFormError(null);
                  setInfoMessage(null);
                }}
                className={`py-1.5 rounded-lg font-ui text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#17303F] text-[#3DF2A6] border border-[#25475A]'
                    : 'text-[#7F9BAA] hover:text-[#E8F1F5]'
                }`}
              >
                {tab === 'login' ? 'Log in' : 'Sign up'}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="block font-coord-mono text-[10px] uppercase tracking-[0.16em] text-[#7F9BAA]">
              USERNAME
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={mode === 'login' ? 'Enter your username' : 'Choose a username'}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0A1520] border border-[#25475A] focus:border-[#3DF2A6] outline-none font-ui text-sm text-[#E8F1F5] placeholder:text-[#7F9BAA]/60"
            />
          </div>

          {mode === 'signup' && (
            <div className="space-y-1">
              <label className="block font-coord-mono text-[10px] uppercase tracking-[0.16em] text-[#7F9BAA]">
                EMAIL
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0A1520] border border-[#25475A] focus:border-[#3DF2A6] outline-none font-ui text-sm text-[#E8F1F5] placeholder:text-[#7F9BAA]/60"
              />
              <p className="font-ui text-[11px] text-[#7F9BAA] leading-snug">
                Used only to recover your account and reset your password. Never shown to other players.
              </p>
            </div>
          )}

          <div className="space-y-1">
            <label className="block font-coord-mono text-[10px] uppercase tracking-[0.16em] text-[#7F9BAA]">
              PASSWORD
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Enter your password' : 'Create a password'}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0A1520] border border-[#25475A] focus:border-[#3DF2A6] outline-none font-ui text-sm text-[#E8F1F5] placeholder:text-[#7F9BAA]/60"
            />
            {mode === 'login' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() =>
                    setInfoMessage('Accounts are coming soon. You can play as a guest.')
                  }
                  className="font-ui text-xs text-[#3DF2A6] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}
          </div>

          {formError && (
            <div className="px-3 py-2 rounded-xl bg-[#FF4D5E]/15 border border-[#FF4D5E]/50 font-ui text-xs font-bold text-[#FF4D5E]">
              {formError}
            </div>
          )}

          {infoMessage && (
            <div className="px-3 py-2 rounded-xl bg-[#3DF2A6]/15 border border-[#3DF2A6]/50 font-ui text-xs font-bold text-[#3DF2A6]">
              {infoMessage}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" className="w-full">
            {mode === 'login' ? 'LOG IN' : 'CREATE ACCOUNT'}
          </Button>
        </form>

        <div className="flex items-center gap-3 text-[#7F9BAA]">
          <span className="h-[1px] flex-1 bg-[#25475A]" />
          <span className="font-ui text-xs">or</span>
          <span className="h-[1px] flex-1 bg-[#25475A]" />
        </div>

        <Button
          variant="secondary"
          size="md"
          className="w-full"
          onClick={() =>
            setInfoMessage('Accounts are coming soon. You can play as a guest.')
          }
        >
          CONTINUE WITH GOOGLE
        </Button>

        <div className="text-center">
          <button
            type="button"
            onClick={onClose}
            className="font-ui text-sm font-semibold text-[#E8F1F5] hover:text-[#3DF2A6] cursor-pointer"
          >
            Continue as guest
          </button>
        </div>

        {mode === 'login' && (
          <div className="pt-2 border-t border-[#25475A] space-y-1 text-xs font-ui text-[#3DF2A6]">
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5" /> Save your wins and losses
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5" /> See your head-to-head record against friends
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5" /> Play from any device
            </div>
          </div>
        )}

        <p className="text-center font-ui text-xs text-[#3DF2A6]">
          Logging in is optional. Guests can always play.
        </p>
      </div>
    </div>
  );
}
