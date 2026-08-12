"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Home } from 'lucide-react';
import api from '../../lib/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login', { email, password });
      const { access_token, role, company_id } = res.data;
      
      localStorage.setItem('token', access_token);
      localStorage.setItem('role', role);
      if (company_id) localStorage.setItem('company_id', company_id.toString());

      // Fetch profile to store the user's display name and company name
      try {
        const profile = await api.get('/auth/profile');
        localStorage.setItem('userId', profile.data.id);
        localStorage.setItem('name', profile.data.name);
        if (profile.data.company) {
          localStorage.setItem('company_name', profile.data.company.name);
          localStorage.setItem('onboarding_completed', profile.data.company.onboarding_completed.toString());
        }
      } catch (err) {
        localStorage.setItem('name', email.split('@')[0]);
      }

      const roleLower = role ? role.toLowerCase() : "";
      const roleMap: Record<string, string> = {
        superadmin: '/admin/companies',
        admin: '/dashboard/admin',
        employee: '/dashboard/employee',
        finance: '/finance/dashboard',
        viewer: '/viewer/dashboard',
      };
      const target = roleMap[roleLower] || '/dashboard/employee';
      router.push(target);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020203] text-white flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Landing Page Navigation Button */}
      <div className="fixed top-6 right-8 z-[60]">
        <Link
          href="/"
          className="group flex items-center gap-2 rounded-full border border-white/10 bg-zinc-900/50 px-4 py-2 text-sm font-medium text-zinc-300 backdrop-blur-md transition-all hover:border-indigo-500/50 hover:bg-zinc-800 hover:text-white hover:shadow-[0_0_20px_rgba(99,102,241,0.2)] active:scale-95"
        >
          <Home className="w-[18px] h-[18px] transition-transform group-hover:scale-110" />
          <span>Landing Page</span>
        </Link>
      </div>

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
          <h1 className="text-4xl font-black text-white tracking-tighter mb-3 leading-tight">Access Command.</h1>
          <p className="text-zinc-500 text-sm font-medium uppercase tracking-widest opacity-60">Authentication Required for Session Initialization</p>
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

          <form onSubmit={handleLogin} className="space-y-8 relative z-10">
            <div className="space-y-3">
              <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600 px-1">Access Identity</label>
              <input 
                type="email" 
                placeholder="name@enterprise.com" 
                value={email}
                onChange={(e) => setEmail(e.target.value)} 
                className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 py-4 text-white placeholder:text-zinc-800 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-sm font-medium"
                required
              />
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600">Encrypted Key</label>
                <Link href="/forgot-password" className="text-[9px] text-indigo-500 hover:text-indigo-400 font-black uppercase tracking-widest">Forgot Password?</Link>
              </div>
              <div className="relative">
                <input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="••••••••" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)} 
                  className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl pl-6 pr-14 py-4 text-white placeholder:text-zinc-800 focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all text-sm font-medium"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-5 top-5 text-zinc-600 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="w-6 h-6" /> : <Eye className="w-6 h-6" />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 px-1">
              <input type="checkbox" id="remember" className="w-4 h-4 rounded border-white/10 bg-white/5 text-indigo-600 focus:ring-indigo-500/20" />
              <label htmlFor="remember" className="text-[10px] text-zinc-600 font-black uppercase tracking-widest cursor-pointer hover:text-zinc-400 transition-colors">Persistent Session</label>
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
                   <span>Verifying...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-3">
                  <span>Initialize Command</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              )}
            </button>
          </form>

          <div className="mt-12 pt-8 border-t border-white/5 text-center relative z-10">
             <p className="text-[10px] text-zinc-600 font-black uppercase tracking-widest mb-4">
               New Organization Deployment?
             </p>
             <Link href="/register-company" className="inline-block text-[10px] font-black uppercase tracking-widest text-white hover:text-indigo-400 transition-colors border-b border-white/20 pb-1">
               Register Infrastructure →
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
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]" />
            <span className="text-[9px] text-zinc-700 font-black uppercase tracking-widest">Secure Link</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_#6366f1]" />
            <span className="text-[9px] text-zinc-700 font-black uppercase tracking-widest">v4.0 Protocol</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
