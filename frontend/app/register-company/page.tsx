'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, 
  User, 
  Globe, 
  ChevronRight, 
  ShieldCheck, 
  ArrowLeft,
  Rocket,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';
import { companyApi } from '@/lib/companyApi';

export default function RegisterCompanyPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    companyName: '',
    companyEmail: '',
    companyPhone: '',
    companyAddress: '',
    industry: 'Technology',
    companySize: '11-50',
    timezone: 'Asia/Kolkata',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
    confirmPassword: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const nextStep = () => {
    if (step === 1) {
      if (!formData.companyName) {
        setError('Company name is required');
        return;
      }
    }
    
    if (step === 2) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!formData.adminName) {
        setError('Administrator name is required');
        return;
      }
      if (!emailRegex.test(formData.adminEmail)) {
        setError('Please enter a valid email address');
        return;
      }
      if (formData.adminPassword.length < 8) {
        setError('Access key must be at least 8 characters long');
        return;
      }
      if (formData.adminPassword !== formData.confirmPassword) {
        setError('Access keys do not match. Please verify your validate key.');
        return;
      }
    }

    setError('');
    setStep(step + 1);
  };

  const prevStep = () => {
    setError('');
    setStep(step - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (formData.adminPassword !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.adminPassword.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    setLoading(true);
    try {
      await companyApi.register({
        company: {
          name: formData.companyName,
          email: formData.companyEmail || undefined,
          phone: formData.companyPhone || undefined,
          address: formData.companyAddress || undefined,
          industry: formData.industry,
          company_size: formData.companySize,
          timezone: formData.timezone
        },
        admin_user: {
          name: formData.adminName,
          email: formData.adminEmail,
          password: formData.adminPassword,
          role: 'Admin',
        },
      });
      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(detail.map((d: any) => d.msg).join(', '));
      } else {
        setError('Failed to register company. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-[#020203] text-white flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full text-center space-y-8 glass-premium p-12 rounded-[3.5rem] border border-emerald-500/20 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent pointer-events-none" />
          <motion.div 
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-24 h-24 bg-emerald-500/10 rounded-3xl flex items-center justify-center mx-auto border border-emerald-500/20 shadow-[0_0_40px_rgba(16,185,129,0.1)]"
          >
            <CheckCircle2 className="w-12 h-12 text-emerald-400" />
          </motion.div>
          <div className="space-y-4">
            <h2 className="text-4xl font-black tracking-tighter">Setup Complete.</h2>
            <p className="text-zinc-500 text-[11px] font-black uppercase tracking-[0.2em] leading-relaxed">
              Your organization <span className="text-white">{formData.companyName}</span> is now active. 
              Initializing workspace...
            </p>
          </div>
          <div className="pt-8">
             <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ duration: 3 }}
                  className="bg-emerald-500 h-full shadow-[0_0_15px_#10b981]" 
                />
             </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020203] text-white selection:bg-indigo-500/30 font-sans flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Orbs */}
      <motion.div 
        animate={{ 
          scale: [1, 1.1, 1],
          opacity: [0.1, 0.2, 0.1],
        }}
        transition={{ duration: 20, repeat: Infinity }}
        className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none" 
      />
      <motion.div 
        animate={{ 
          scale: [1.1, 1, 1.1],
          opacity: [0.05, 0.15, 0.05],
        }}
        transition={{ duration: 25, repeat: Infinity }}
        className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-purple-600/10 rounded-full blur-[140px] pointer-events-none" 
      />

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="w-full max-w-5xl z-10">
        <div className="text-center mb-16">
          <Link href="/" className="inline-flex items-center gap-4 mb-10 group">
            <div className="w-14 h-14 bg-white text-black rounded-2xl flex items-center justify-center shadow-2xl group-hover:scale-110 transition-all duration-500">
              <span className="text-2xl font-black">I</span>
            </div>
            <span className="text-4xl font-black tracking-tighter text-white uppercase">Inteli<span className="text-gradient">core</span></span>
          </Link>
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter mb-4 leading-tight">Register Infrastructure.</h1>
          <p className="text-zinc-500 text-[11px] font-black uppercase tracking-[0.4em] opacity-80">Workspace Initialization Protocol v4.0</p>
        </div>

        {/* Multi-Step Glass Container */}
        <div className="glass-premium rounded-[3.5rem] border border-white/10 shadow-[0_0_100px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col md:flex-row min-h-[650px]">
          
          {/* Sidebar / Progress */}
          <div className="w-full md:w-80 bg-white/[0.02] border-r border-white/5 p-12 flex flex-col justify-between">
            <div className="space-y-12">
              {[
                { s: 1, label: "Entity Data", icon: Building2 },
                { s: 2, label: "Command Access", icon: User },
                { s: 3, label: "Regional Config", icon: Globe }
              ].map((item) => (
                <div key={item.s} className="flex items-center gap-6 group">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${step >= item.s ? 'bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.2)]' : 'bg-white/5 text-zinc-700 border border-white/5'}`}>
                    <item.icon className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col">
                    <span className={`text-[9px] font-black uppercase tracking-widest ${step >= item.s ? 'text-indigo-400' : 'text-zinc-800'}`}>Step 0{item.s}</span>
                    <span className={`text-[11px] font-black uppercase tracking-widest ${step >= item.s ? 'text-white' : 'text-zinc-700'}`}>{item.label}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block">
              <div className="p-6 bg-white/5 rounded-3xl border border-white/5">
                <div className="flex items-center gap-3 mb-3">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-emerald-500">Security Vault</span>
                </div>
                <p className="text-[9px] text-zinc-600 font-bold uppercase leading-relaxed tracking-wider">
                  All data is encrypted with military-grade protocols before ingestion.
                </p>
              </div>
            </div>
          </div>

          {/* Main Form Area */}
          <div className="flex-1 p-12 md:p-20 relative overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="h-full flex flex-col justify-between"
              >
                <div>
                  {step === 1 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-3xl font-black tracking-tighter mb-2">Corporate Identity.</h2>
                        <p className="text-zinc-500 text-xs font-medium uppercase tracking-widest opacity-60">Primary Metadata for your organization</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="md:col-span-2 space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Legal Entity Name</label>
                          <input
                            type="text"
                            name="companyName"
                            required
                            value={formData.companyName}
                            onChange={handleChange}
                            className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 focus:bg-white/[0.05] transition-all"
                            placeholder="e.g. Nexus Corp International"
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Industry Vertical</label>
                          <select
                            name="industry"
                            value={formData.industry}
                            onChange={handleChange}
                            className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 appearance-none cursor-pointer [color-scheme:dark]"
                          >
                            <option value="Technology" className="bg-[#020203] text-white">Technology</option>
                            <option value="Education" className="bg-[#020203] text-white">Education</option>
                            <option value="Finance" className="bg-[#020203] text-white">Finance</option>
                            <option value="Construction" className="bg-[#020203] text-white">Construction</option>
                            <option value="Manufacturing" className="bg-[#020203] text-white">Manufacturing</option>
                          </select>
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Organization Magnitude</label>
                          <select
                            name="companySize"
                            value={formData.companySize}
                            onChange={handleChange}
                            className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 appearance-none cursor-pointer [color-scheme:dark]"
                          >
                            <option value="1-10" className="bg-[#020203] text-white">1-10 personnel</option>
                            <option value="11-50" className="bg-[#020203] text-white">11-50 personnel</option>
                            <option value="51-200" className="bg-[#020203] text-white">51-200 personnel</option>
                            <option value="201-500" className="bg-[#020203] text-white">201-500 personnel</option>
                            <option value="500+" className="bg-[#020203] text-white">500+ personnel</option>
                          </select>
                        </div>
                        <div className="md:col-span-2 space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Global Headquarters</label>
                          <textarea
                            name="companyAddress"
                            rows={2}
                            value={formData.companyAddress}
                            onChange={handleChange}
                            className="w-full bg-white/[0.03] border border-white/5 rounded-2xl px-6 py-4 text-sm font-medium focus:outline-none focus:border-white/20 transition-all resize-none"
                            placeholder="Physical address for billing & legal compliance..."
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-3xl font-black tracking-tighter mb-2">Command Authority.</h2>
                        <p className="text-zinc-500 text-xs font-medium uppercase tracking-widest opacity-60">Primary Administrator Credentials</p>
                      </div>
                      <div className="space-y-8">
                        <div className="space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Full Legal Name</label>
                          <input
                            type="text"
                            name="adminName"
                            required
                            value={formData.adminName}
                            onChange={handleChange}
                            className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 transition-all"
                            placeholder="John R. Doe"
                          />
                        </div>
                        <div className="space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Primary Access Email</label>
                          <input
                            type="email"
                            name="adminEmail"
                            required
                            value={formData.adminEmail}
                            onChange={handleChange}
                            className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 transition-all"
                            placeholder="john@nexus.corp"
                          />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-3">
                            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Access Key</label>
                            <input
                              type="password"
                              name="adminPassword"
                              required
                              value={formData.adminPassword}
                              onChange={handleChange}
                              className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 transition-all"
                              placeholder="••••••••"
                            />
                          </div>
                          <div className="space-y-3">
                            <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Validate Key</label>
                            <input
                              type="password"
                              name="confirmPassword"
                              required
                              value={formData.confirmPassword}
                              onChange={handleChange}
                              className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 transition-all"
                              placeholder="••••••••"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-10">
                      <div>
                        <h2 className="text-3xl font-black tracking-tighter mb-2">Regional Protocol.</h2>
                        <p className="text-zinc-500 text-xs font-medium uppercase tracking-widest opacity-60">Localization and Governance</p>
                      </div>
                      <div className="space-y-10">
                        <div className="space-y-3">
                          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 px-1">Operational Timezone</label>
                          <select
                            name="timezone"
                            value={formData.timezone}
                            onChange={handleChange}
                            className="w-full h-16 bg-white/[0.03] border border-white/5 rounded-2xl px-6 text-sm font-medium focus:outline-none focus:border-white/20 appearance-none cursor-pointer [color-scheme:dark]"
                          >
                            <option value="Asia/Kolkata" className="bg-[#020203] text-white">IST (Indian Standard Time)</option>
                            <option value="UTC" className="bg-[#020203] text-white">UTC (Universal Time)</option>
                            <option value="America/New_York" className="bg-[#020203] text-white">EST (Eastern Standard Time)</option>
                            <option value="Europe/London" className="bg-[#020203] text-white">GMT (London)</option>
                            <option value="Asia/Dubai" className="bg-[#020203] text-white">GST (Dubai)</option>
                          </select>
                        </div>
                        
                        <div className="p-8 bg-indigo-500/5 border border-indigo-500/10 rounded-[2rem] space-y-4">
                          <div className="flex items-center gap-3">
                            <Rocket className="w-5 h-5 text-indigo-400" />
                            <h4 className="text-xs font-black uppercase tracking-widest text-indigo-400">Ready for Deployment</h4>
                          </div>
                          <p className="text-[11px] text-zinc-500 font-bold uppercase leading-relaxed tracking-wider">
                            By initializing deployment, you authorize Intelicore to provision a private instance for <span className="text-white">{formData.companyName || "your entity"}</span>. You will have full administrative control immediately.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {error && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-10 p-6 bg-rose-500/5 border border-rose-500/10 rounded-2xl text-rose-400 text-[10px] font-black uppercase tracking-widest leading-relaxed flex items-center gap-4"
                  >
                    <span className="text-rose-500 text-lg">⚠</span> {error}
                  </motion.div>
                )}

                <div className="mt-16 flex items-center justify-between">
                  {step > 1 ? (
                    <button
                      onClick={prevStep}
                      className="flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-zinc-600 hover:text-white transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back
                    </button>
                  ) : (
                    <Link href="/login" className="text-[10px] font-black uppercase tracking-widest text-zinc-600 hover:text-white transition-colors flex items-center gap-3">
                      <ArrowLeft className="w-4 h-4" />
                      Abort & Login
                    </Link>
                  )}

                  <div className="flex items-center gap-6">
                    {step < 3 ? (
                      <button
                        onClick={nextStep}
                        className="h-16 px-10 bg-white text-black rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center gap-3 hover:bg-zinc-200 transition-all active:scale-[0.98]"
                      >
                        Next Stage
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={handleSubmit}
                        disabled={loading}
                        className="h-16 px-10 bg-indigo-600 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center gap-3 hover:bg-indigo-500 transition-all active:scale-[0.98] disabled:opacity-50 shadow-2xl shadow-indigo-600/20"
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                            Deploying...
                          </>
                        ) : (
                          <>
                            Initialize Deployment
                            <Rocket className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        
        <div className="mt-12 text-center">
           <p className="text-[9px] text-zinc-700 font-black uppercase tracking-[0.3em]">
             System Node: US-EAST-1 // Encryption Status: AES-256-GCM
           </p>
        </div>
      </div>
    </div>
  );
}
