import React, { useState } from 'react';
import {
  X,
  User as UserIcon,
  Mail,
  Lock,
  Clock,
  Glasses,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  UserPlus,
  LogIn,
  Eye,
  EyeOff,
  AlertCircle
} from 'lucide-react';
import { User } from '../types';
import { apiService } from '../services/api';

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onSuccess: (user: User) => void;
  initialMode?: 'login' | 'register';
  isPage?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'login',
  isPage = false,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Software Engineer');
  const [targetDailyHours, setTargetDailyHours] = useState(6);
  const [wearsGlasses, setWearsGlasses] = useState(true);

  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [nameError, setNameError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen && !isPage) return null;

  const resetFormState = () => {
    setErrorMessage('');
    setSuccessMessage('');
    setEmailError('');
    setPasswordError('');
    setNameError('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFormState();

    let hasErr = false;
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setEmailError('Please enter your email address.');
      hasErr = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      hasErr = true;
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      hasErr = true;
    }

    if (hasErr) return;

    setIsSubmitting(true);
    const res = await apiService.login(trimmedEmail, password);
    setIsSubmitting(false);

    if (res.success && res.user) {
      setSuccessMessage(`Welcome back, ${res.user.name}! 👋 Redirecting to dashboard...`);
      setTimeout(() => {
        onSuccess(res.user!);
        if (onClose) onClose();
      }, 400);
    } else {
      setErrorMessage(res.error || 'Incorrect email or password. Please try again.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    resetFormState();

    let hasErr = false;
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setNameError('Please enter your full name.');
      hasErr = true;
    }

    if (!trimmedEmail) {
      setEmailError('Please enter your email address.');
      hasErr = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      hasErr = true;
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      hasErr = true;
    } else if (password.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      hasErr = true;
    }

    if (hasErr) return;

    setIsSubmitting(true);
    const res = await apiService.register({
      name: trimmedName,
      email: trimmedEmail,
      password,
      role,
      targetDailyScreenMinutes: targetDailyHours * 60,
      wearsGlasses,
    });
    setIsSubmitting(false);

    if (res.success && res.user) {
      setSuccessMessage('Account created successfully! Welcome to EyeGuard AI 🎉');
      setTimeout(() => {
        onSuccess(res.user!);
        if (onClose) onClose();
      }, 500);
    } else {
      setErrorMessage(res.error || 'Registration failed. Please try again.');
    }
  };

  const formContent = (
    <div className="space-y-6">
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-xl shadow-emerald-500/20 mx-auto flex items-center justify-center">
          <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
            <Eye className="w-7 h-7 text-emerald-400" />
          </div>
        </div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight">
          {mode === 'login' ? 'Sign In to EyeGuard AI' : 'Create Your Wellness Profile'}
        </h2>
        <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
          {mode === 'login'
            ? 'Authenticate to unlock computer-vision monitoring, 20-20-20 breaks, and personalized analytics.'
            : 'Start your journey to healthy digital vision habits and ocular strain prevention.'}
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex p-1 bg-slate-950 rounded-xl border border-slate-800/80 shadow-inner">
        <button
          type="button"
          onClick={() => { setMode('login'); resetFormState(); }}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-lg transition-all duration-200 flex items-center justify-center space-x-1.5 ${
            mode === 'login' ? 'bg-emerald-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
          }`}
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Sign In</span>
        </button>
        <button
          type="button"
          onClick={() => { setMode('register'); resetFormState(); }}
          className={`flex-1 py-2.5 text-xs font-extrabold rounded-lg transition-all duration-200 flex items-center justify-center space-x-1.5 ${
            mode === 'register' ? 'bg-emerald-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Create Account</span>
        </button>
      </div>

      {/* Alerts */}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs text-center font-semibold flex items-center justify-center space-x-2 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
      {successMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs text-center font-semibold flex items-center justify-center space-x-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {mode === 'login' ? (
        <form noValidate onSubmit={handleLogin} className="space-y-4">
          {/* Email Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(''); setErrorMessage(''); }}
                placeholder="alex.rivera@university.edu"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border ${
                  emailError ? 'border-rose-500 focus:ring-rose-500/20' : 'border-slate-800 focus:border-emerald-500 focus:ring-emerald-500/20'
                } text-white text-xs placeholder:text-slate-600 focus:outline-none focus:ring-2 transition`}
              />
            </div>
            {emailError && (
              <p className="text-[11px] font-semibold text-rose-400 mt-1 flex items-center space-x-1">
                <span>{emailError}</span>
              </p>
            )}
          </div>

          {/* Password Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPasswordError(''); setErrorMessage(''); }}
                placeholder="••••••••"
                className={`w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border ${
                  passwordError ? 'border-rose-500 focus:ring-rose-500/20' : 'border-slate-800 focus:border-emerald-500 focus:ring-emerald-500/20'
                } text-white text-xs placeholder:text-slate-600 focus:outline-none focus:ring-2 transition`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition"
                title={showPassword ? 'Hide Password' : 'Show Password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <p className="text-[11px] font-semibold text-rose-400 mt-1 flex items-center space-x-1">
                <span>{passwordError}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="eyeguard-signin-btn relative overflow-hidden w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition flex items-center justify-center space-x-2 disabled:opacity-50 mt-2"
          >
            <span>{isSubmitting ? 'Signing In...' : 'Sign In & Access Dashboard'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <form noValidate onSubmit={handleRegister} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300">Full Name</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={name}
                onChange={(e) => { setName(e.target.value); setNameError(''); }}
                placeholder="Dr. Sarah Chen"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border ${
                  nameError ? 'border-rose-500' : 'border-slate-800'
                } text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition`}
              />
            </div>
            {nameError && (
              <p className="text-[11px] font-semibold text-rose-400 mt-1">{nameError}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
                placeholder="sarah.chen@techlabs.io"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border ${
                  emailError ? 'border-rose-500' : 'border-slate-800'
                } text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition`}
              />
            </div>
            {emailError && (
              <p className="text-[11px] font-semibold text-rose-400 mt-1">{emailError}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-300">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPasswordError(''); }}
                placeholder="At least 6 characters"
                className={`w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950 border ${
                  passwordError ? 'border-rose-500' : 'border-slate-800'
                } text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {passwordError && (
              <p className="text-[11px] font-semibold text-rose-400 mt-1">{passwordError}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">Role / Designation</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500 transition"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-300">Daily Screen Target</label>
              <select
                value={targetDailyHours}
                onChange={(e) => setTargetDailyHours(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500 transition"
              >
                <option value={4}>4 Hours</option>
                <option value={6}>6 Hours (Default)</option>
                <option value={8}>8 Hours</option>
                <option value={10}>10 Hours</option>
              </select>
            </div>
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <input
              type="checkbox"
              id="glasses"
              checked={wearsGlasses}
              onChange={(e) => setWearsGlasses(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-950 border-slate-800 text-emerald-500 focus:ring-emerald-500/20"
            />
            <label htmlFor="glasses" className="text-xs text-slate-300 font-semibold cursor-pointer">
              I wear glasses / contact lenses
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="eyeguard-signin-btn relative overflow-hidden w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-110 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition flex items-center justify-center space-x-2 disabled:opacity-50 mt-2"
          >
            <span>{isSubmitting ? 'Creating Profile...' : 'Complete Registration'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Footer Security Badge */}
      <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 text-[11px] text-slate-400 flex items-center justify-center space-x-2">
        <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0" />
        <span className="font-semibold text-slate-300">Local Password Hashing & End-to-End JWT Session Security</span>
      </div>
    </div>
  );

  if (isPage) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl relative z-10">
          {formContent}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative">
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {formContent}
      </div>
    </div>
  );
};
