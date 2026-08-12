"use client";

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Mail, Key, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import api from '../../lib/api';

export default function ForgotPassword() {
  const [step, setStep] = useState(1); // 1: Email Request, 2: Verify OTP, 3: Set New Password
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [devCode, setDevCode] = useState('');
  const [resetToken, setResetToken] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setDevCode('');
    setLoading(true);

    // Client-side format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address format.');
      setLoading(false);
      return;
    }

    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      setSuccess(res.data.message || 'Verification code has been generated.');
      if (res.data.dev_code) {
        setDevCode(res.data.dev_code);
      }
      setStep(2);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('No user as that mail.');
      } else {
        setError(err.response?.data?.detail || 'Failed to request recovery code. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (code.trim().length !== 6) {
      setError('Verification code must be exactly 6 digits.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/verify-code', { email: email.trim(), code: code.trim() });
      setSuccess('Verification code verified successfully!');
      setResetToken(res.data.reset_token);
      setStep(3);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        token: resetToken,
        new_password: password
      });
      setSuccess('Password updated successfully! Redirecting to login gateway...');
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020203] text-white flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Immersive Background Orbs */}
      <motion.div 
        animate={{ 
          scale: [1, 1.2, 1],
          opacity: [0.1, 0.2, 0.1],
        }}
        transition={{ duration: 15, repeat: Infinity }}
        className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" 
      />
      <motion.div 
        animate={{ 
          scale: [1.2, 1, 1.2],
          opacity: [0.05, 0.15, 0.05],
        }}
        transition={{ duration: 20, repeat: Infinity }}
        className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" 
      />

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="w-full max-w-[460px] z-10">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <Link href="/" className="inline-flex items-center gap-3 mb-8 group">
            <div className="w-12 h-12 bg-white text-black rounded-2xl flex items-center justify-center group-hover:scale-110 transition-all duration-500 shadow-[0_0_20px_rgba(255,255,255,0.2)]">
              <span className="text-xl font-black">I</span>
            </div>
            <span className="text-3xl font-black tracking-tighter text-white">Intelicore <span className="text-gradient">ERP</span></span>
          </Link>
          <h1 className="text-4xl font-black text-white tracking-tighter mb-3 leading-tight">
            {step === 1 && "Recover Key."}
            {step === 2 && "Verification."}
            {step === 3 && "Reset Password."}
          </h1>
          <p className="text-zinc-500 text-sm font-medium uppercase tracking-widest opacity-60">
            {step === 1 && "Identity verification & credential reset"}
            {step === 2 && "Input your 6-digit security code"}
            {step === 3 && "Initialize new encrypted credentials"}
          </p>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="glass-premium rounded-[2.5rem] p-10 border border-white/10 relative overflow-hidden"
        >
          {/* Subtle Scanline */}
          <div className="absolute inset-0 pointer-events-none opacity-[0.02] overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white to-transparent animate-scanline" />
          </div>

          {step === 1 && (
            <form onSubmit={handleSendCode} className="space-y-8 relative z-10">
              <div className="space-y-3">
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 px-1">Verify Registered Email</label>
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="name@enterprise.com" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)} 
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-6 py-4 text-white placeholder:text-zinc-800 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-sm font-medium"
                    required
                  />
                  <Mail className="absolute left-5 top-5 w-6 h-6 text-zinc-600 pointer-events-none" />
                </div>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-5 bg-rose-500/5 border border-rose-500/10 rounded-2xl text-rose-400 text-[10px] font-black uppercase tracking-wider leading-relaxed flex items-center gap-4"
                >
                  <span className="text-rose-500 text-lg">⚠</span>
                  {error}
                </motion.div>
              )}

              <button 
                type="submit" 
                disabled={loading}
                className="group relative w-full h-16 bg-white text-black font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-2xl transition-all active:scale-[0.98] disabled:opacity-50 overflow-hidden hover:bg-zinc-200"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-3">
                     <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                     <span>Verifying Identity...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-3">
                    <span>Send Verification Code</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                )}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyCode} className="space-y-8 relative z-10">
              <div className="space-y-3">
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 px-1">6-Digit Verification Code</label>
                <div className="relative">
                  <input 
                    type="text" 
                    placeholder="••••••" 
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} 
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-6 py-4 text-white placeholder:text-zinc-800 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-center tracking-[0.5em] text-lg font-bold"
                    required
                  />
                  <Key className="absolute left-5 top-5 w-6 h-6 text-zinc-600 pointer-events-none" />
                </div>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-5 bg-rose-500/5 border border-rose-500/10 rounded-2xl text-rose-400 text-[10px] font-black uppercase tracking-wider leading-relaxed flex items-center gap-4"
                >
                  <span className="text-rose-500 text-lg">⚠</span>
                  {error}
                </motion.div>
              )}

              {success && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-5 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl text-emerald-400 text-[10px] font-black uppercase tracking-wider leading-relaxed"
                >
                  <div className="flex items-center gap-4">
                    <span className="text-emerald-500 text-lg">✓</span>
                    <span>{success}</span>
                  </div>
                </motion.div>
              )}

              <div className="flex gap-4">
                <button 
                  type="button"
                  onClick={() => { setStep(1); setError(''); setSuccess(''); }}
                  className="w-1/3 h-16 bg-white/5 border border-white/5 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl hover:bg-white/10 transition-all"
                >
                  Back
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="flex-1 h-16 bg-white text-black font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-2xl transition-all hover:bg-zinc-200"
                >
                  {loading ? 'Verifying Code...' : 'Verify Code'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-6 relative z-10">
              <div className="space-y-2.5">
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 px-1">New Encrypted Key</label>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="••••••••" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)} 
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-14 py-4 text-white placeholder:text-zinc-800 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-sm font-medium"
                    required
                  />
                  <Key className="absolute left-5 top-5 w-6 h-6 text-zinc-600 pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-5 text-zinc-600 hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-6 h-6" /> : <Eye className="w-6 h-6" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 px-1">Confirm Encrypted Key</label>
                <div className="relative">
                  <input 
                    type={showConfirmPassword ? "text" : "password"} 
                    placeholder="••••••••" 
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)} 
                    className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-14 pr-14 py-4 text-white placeholder:text-zinc-800 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-sm font-medium"
                    required
                  />
                  <ShieldCheck className="absolute left-5 top-5 w-6 h-6 text-zinc-600 pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-5 top-5 text-zinc-600 hover:text-white transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-6 h-6" /> : <Eye className="w-6 h-6" />}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-5 bg-rose-500/5 border border-rose-500/10 rounded-2xl text-rose-400 text-[10px] font-black uppercase tracking-wider leading-relaxed flex items-center gap-4"
                >
                  <span className="text-rose-500 text-lg">⚠</span>
                  {error}
                </motion.div>
              )}

              {success && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="p-5 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl text-emerald-400 text-[10px] font-black uppercase tracking-wider leading-relaxed flex items-center gap-4"
                >
                  <span className="text-emerald-500 text-lg">✓</span>
                  {success}
                </motion.div>
              )}

              <button 
                type="submit" 
                disabled={loading}
                className="group relative w-full h-16 bg-white text-black font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-2xl transition-all active:scale-[0.98] disabled:opacity-50 overflow-hidden hover:bg-zinc-200"
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-3">
                     <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                     <span>Resetting Password...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-3">
                    <span>Commit New Key</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                )}
              </button>
            </form>
          )}

          <div className="mt-12 pt-8 border-t border-white/5 text-center relative z-10 flex justify-between items-center">
             <Link href="/" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white transition-colors">
               <ArrowLeft className="w-3.5 h-3.5" /> Return Home
             </Link>
             <Link href="/login" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-indigo-400 hover:text-indigo-300 transition-colors">
               Login Gateway
             </Link>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="mt-12 flex items-center justify-center gap-6"
        >
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_#6366f1]" />
            <span className="text-[9px] text-zinc-700 font-black uppercase tracking-widest">v4.0 Protocol</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
