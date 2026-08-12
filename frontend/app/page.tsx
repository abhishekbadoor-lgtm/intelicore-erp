"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { motion, useScroll, useTransform, useInView, useMotionValue, useReducedMotion, AnimatePresence, animate } from "framer-motion";
import { 
  Users, 
  BarChart3, 
  Package, 
  ShieldCheck, 
  Zap, 
  Globe, 
  ChevronRight, 
  Cpu, 
  MessageSquare, 
  Layers, 
  Workflow,
  ArrowRight,
  Eye,
  EyeOff
} from "lucide-react";

import api from "../lib/api";
import LandingNavbar from "@/components/LandingNavbar";
import LandingFooter from "@/components/LandingFooter";

function AnimatedCounter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-50px" });
  const prefersReducedMotion = useReducedMotion();

  // Extract digits, dots, etc.
  const numericMatch = value.match(/[\d.]+/);
  const suffix = value.replace(/[\d.]+/, "");
  const numericValue = numericMatch ? parseFloat(numericMatch[0]) : 0;

  const count = useMotionValue(0);
  
  // Format based on value characteristics
  const rounded = useTransform(count, (latest) => {
    // If original is float (contains dot), format with correct decimals
    if (value.includes(".")) {
      const decimals = value.split(".")[1]?.replace(/[^\d]/g, "").length || 1;
      return latest.toFixed(decimals);
    }
    return Math.round(latest).toString();
  });

  useEffect(() => {
    if (prefersReducedMotion) {
      count.set(numericValue);
      return;
    }
    if (inView) {
      const controls = animate(count, numericValue, {
        duration: 2,
        ease: [0.16, 1, 0.3, 1], // easeOutExpo
      });
      return () => controls.stop();
    }
  }, [inView, numericValue, count, prefersReducedMotion]);

  return (
    <span ref={ref} className="tabular-nums">
      <motion.span>{rounded}</motion.span>
      <span>{suffix}</span>
    </span>
  );
}

export default function Home() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const router = useRouter();

  const [loginRole, setLoginRole] = useState<"SuperAdmin" | "Admin" | "Employee">("Admin");

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const res = await api.post("/auth/login", { email: username, password });
      const { role, company_id } = res.data;

      const roleLower = role ? role.toLowerCase() : "";

      // Validate that the user is logging in through the correct portal
      if (loginRole === "SuperAdmin" && roleLower !== "superadmin") {
        setError("This gateway is restricted to Platform SuperAdmins.");
        setIsSubmitting(false);
        return;
      }
      if (loginRole === "Admin" && roleLower !== "admin") {
        setError("This gateway is restricted to Company Administrators.");
        setIsSubmitting(false);
        return;
      }
      if (loginRole === "Employee" && !["employee", "finance", "viewer"].includes(roleLower)) {
        setError("This gateway is for staff members. Please use the Admin Gateway.");
        setIsSubmitting(false);
        return;
      }

      localStorage.setItem("token", res.data.access_token);
      localStorage.setItem("role", role);
      if (company_id) localStorage.setItem("company_id", company_id.toString());

      if (roleLower === "superadmin") {
        router.push("/admin/companies");
      } else if (roleLower === "admin") {
        router.push("/dashboard/admin");
      } else if (roleLower === "finance") {
        router.push("/finance/dashboard");
      } else if (roleLower === "viewer") {
        router.push("/viewer/dashboard");
      } else {
        router.push("/dashboard/employee");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Login failed. Check your credentials.");
      } else {
        setError("Login failed. Check your credentials.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerQuickDemoLogin = async (email: string, pass: string, role: "Admin" | "Employee") => {
    setError("");
    setIsSubmitting(true);
    setLoginRole(role);
    setUsername(email);
    setPassword(pass);

    try {
      const res = await api.post("/auth/login", { email, password: pass });
      const { role: resRole, company_id } = res.data;
      const roleLower = resRole ? resRole.toLowerCase() : "";

      localStorage.setItem("token", res.data.access_token);
      localStorage.setItem("role", resRole);
      if (company_id) localStorage.setItem("company_id", company_id.toString());

      if (roleLower === "admin") {
        router.push("/dashboard/admin");
      } else if (roleLower === "finance") {
        router.push("/finance/dashboard");
      } else if (roleLower === "viewer") {
        router.push("/viewer/dashboard");
      } else {
        router.push("/dashboard/employee");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.detail || "Demo login failed.");
      } else {
        setError("Demo login failed.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleConfig = {
    SuperAdmin: { title: "Platform Core", desc: "Global system oversight", icon: <ShieldCheck className="w-5 h-5 text-emerald-400" />, accent: "from-emerald-500 to-teal-600 shadow-emerald-500/20" },
    Admin: { title: "Business Command", desc: "Organization management", icon: <Layers className="w-5 h-5 text-indigo-400" />, accent: "from-indigo-500 to-purple-600 shadow-indigo-500/20" },
    Employee: { title: "Staff Portal", desc: "Self-service & productivity", icon: <Users className="w-5 h-5 text-purple-400" />, accent: "from-purple-500 to-pink-600 shadow-purple-500/20" }
  };

  const fadeIn = {
    initial: { opacity: 0, y: 25 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-100px" },
    transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] }
  };

  const modules = [
    { title: "Human Resources", desc: "Manage payroll, attendance, leave, and performance in one place.", icon: Users, color: "bg-blue-500/10 text-blue-500" },
    { title: "Finance & Payroll", desc: "Comprehensive financial tracking with automated payroll processing.", icon: BarChart3, color: "bg-emerald-500/10 text-emerald-500" },
    { title: "Inventory Control", desc: "Real-time stock management with predictive restock alerts.", icon: Package, color: "bg-orange-500/10 text-orange-500" },
    { title: "Project Management", desc: "Agile boards and task tracking for seamless team collaboration.", icon: Workflow, color: "bg-purple-500/10 text-purple-500" },
    { title: "Sales & CRM", desc: "Boost conversion with intelligent lead scoring and pipeline management.", icon: Globe, color: "bg-indigo-500/10 text-indigo-500" },
    { title: "Communication", desc: "Secure internal messaging and real-time notification engine.", icon: MessageSquare, color: "bg-rose-500/10 text-rose-500" }
  ];

  return (
    <div className="min-h-screen bg-[#020203] text-white selection:bg-indigo-500/30 font-sans overflow-x-hidden">
      <LandingNavbar />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-40 overflow-hidden">
        {/* Advanced Dynamic Background */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-[10%] -left-[10%] w-[60%] h-[60%] bg-indigo-600/15 blur-[130px] rounded-full animate-float-blob-1" />
          <div className="absolute top-[20%] -right-[5%] w-[40%] h-[40%] bg-emerald-600/10 blur-[110px] rounded-full animate-float-blob-2" />
          <div className="absolute bottom-[10%] left-[20%] w-[35%] h-[35%] bg-purple-600/10 blur-[90px] rounded-full animate-float-blob-3" />
          
          {/* Refined Grid Pattern with Grid Lines & Dots */}
          <div className="absolute inset-0 bg-grid-lines bg-dot-grid opacity-60 [mask-image:radial-gradient(ellipse_65%_55%_at_50%_0%,#000_70%,transparent_100%)]" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col lg:flex-row items-center gap-16 lg:gap-32">
            <div className="flex-1 text-center lg:text-left">
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8 inline-flex items-center rounded-full border border-white/10 bg-white/5 px-4 py-2 backdrop-blur-xl"
              >
                <span className="mr-3 flex h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]"></span>
                <span className="text-[10px] font-black tracking-[0.2em] text-emerald-400 uppercase">Enterprise OS 4.0</span>
              </motion.div>

              <motion.h1 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="text-6xl md:text-8xl lg:text-9xl font-black tracking-tighter mb-8 leading-[0.85] relative"
              >
                Orchestrate <br />
                <span className="text-gradient">
                  Intelligence.
                </span>
                {/* Glow behind title */}
                <div className="absolute -inset-x-10 top-0 h-40 bg-indigo-500/5 blur-[120px] pointer-events-none rounded-full" />
              </motion.h1>

              <motion.p 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-2xl text-lg md:text-xl text-zinc-400 font-medium leading-relaxed mb-12 mx-auto lg:mx-0 opacity-80"
              >
                Intelicore ERP is the unified nervous system for the modern enterprise. 
                Seamlessly integrate your operations, finance, and human capital with autonomous AI.
              </motion.p>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-6"
              >
                <Link
                  href="/register-company"
                  className="group relative w-full sm:w-auto h-16 px-10 rounded-full bg-white text-black font-black text-sm uppercase tracking-widest flex items-center justify-center transition-all duration-300 hover:scale-105 hover:-translate-y-0.5 active:scale-95 active:translate-y-0 shadow-lg hover:shadow-white/10"
                >
                  <span className="relative z-10">Start Deployment</span>
                  <ArrowRight className="ml-2 w-5 h-5 relative z-10 group-hover:translate-x-1.5 transition-transform duration-300" />
                  <div className="absolute inset-0 bg-white rounded-full blur-xl opacity-0 group-hover:opacity-20 transition-opacity" />
                </Link>
                <Link
                  href="#features"
                  className="w-full sm:w-auto h-16 px-10 rounded-full border border-white/10 bg-white/5 backdrop-blur-md text-white font-bold text-sm uppercase tracking-widest flex items-center justify-center hover:bg-white/10 hover:border-white/20 hover:-translate-y-0.5 transition-all duration-300 border-b-white/25 active:translate-y-0 active:scale-98"
                >
                  Systems Overview
                </Link>
              </motion.div>
            </div>

            {/* Immersive Multi-Role Gateway */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.96, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-[440px]"
            >
              <div className="relative group">
                <div className={`absolute -inset-0.5 bg-gradient-to-br ${roleConfig[loginRole].accent} rounded-[2.5rem] blur opacity-25 group-hover:opacity-45 transition-opacity duration-700`} />
                <div className="relative bg-[#080809]/85 backdrop-blur-3xl border border-white/10 rounded-[2.4rem] p-10 shadow-2xl overflow-hidden glass-premium-glow">
                  
                  {/* Subtle Scanline Animation */}
                  <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-[0.04]">
                    <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-white/10 to-transparent animate-scanline" />
                  </div>

                  {/* Role Switcher */}
                  <div className="flex p-1.5 bg-white/5 rounded-2xl mb-10 border border-white/5 relative z-10">
                    {(["SuperAdmin", "Admin", "Employee"] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => { setLoginRole(r); setError(""); }}
                        className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all relative z-10 cursor-pointer ${loginRole === r ? "text-white" : "text-zinc-500 hover:text-zinc-300"}`}
                      >
                        {loginRole === r && (
                          <motion.div 
                            layoutId="activeRole"
                            className="absolute inset-0 bg-white/10 rounded-xl border border-white/10 shadow-lg"
                            transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                          />
                        )}
                        <span className="relative z-20">
                          {r === "SuperAdmin" ? "Core" : r === "Admin" ? "Command" : "Staff"}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-5 mb-10 relative z-10">
                    <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform duration-500">
                      {roleConfig[loginRole].icon}
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-white leading-none mb-1.5">{roleConfig[loginRole].title}</h3>
                      <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-widest opacity-60">{roleConfig[loginRole].desc}</p>
                    </div>
                  </div>
                  
                  <form className="space-y-6 relative z-10" onSubmit={handleLogin}>
                    <div className="space-y-2.5">
                      <label className="block text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-black px-1">Access Identity</label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full h-16 bg-white/[0.02] border border-white/5 rounded-2xl px-6 text-sm focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.05] focus:ring-1 focus:ring-indigo-500/30 transition-all duration-300 placeholder:text-zinc-600"
                        placeholder={loginRole === "SuperAdmin" ? "Enter System ID" : loginRole === "Admin" ? "Administrator Email" : "Employee ID/Email"}
                        required
                      />
                    </div>
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-center px-1">
                        <label className="block text-[10px] uppercase tracking-[0.2em] text-zinc-500 font-black">Encrypted Key</label>
                        <Link href="/forgot-password" className="text-[9px] text-indigo-500 hover:text-indigo-400 font-black uppercase tracking-widest transition-colors duration-300">Forgot Password?</Link>
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full h-16 bg-white/[0.02] border border-white/5 rounded-2xl pl-6 pr-14 text-sm focus:outline-none focus:border-indigo-500/50 focus:bg-white/[0.05] focus:ring-1 focus:ring-indigo-500/30 transition-all duration-300 placeholder:text-zinc-600"
                          placeholder="••••••••"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-5 top-5 text-zinc-500 hover:text-white transition-colors duration-300"
                        >
                          {showPassword ? <EyeOff className="w-6 h-6" /> : <Eye className="w-6 h-6" />}
                        </button>
                      </div>
                    </div>
                    
                    {error && (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }} 
                        animate={{ opacity: 1, scale: 1 }}
                        className="text-[10px] font-bold text-rose-400 bg-rose-400/5 border border-rose-400/10 p-5 rounded-2xl leading-relaxed uppercase tracking-wider"
                      >
                        <span className="mr-2 text-rose-500">⚠</span> {error}
                      </motion.div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="group relative w-full h-16 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-zinc-100 active:scale-[0.98] transition-all hover:scale-[1.01] hover:shadow-white/5 disabled:opacity-50 overflow-hidden cursor-pointer"
                    >
                      {isSubmitting ? (
                        <div className="flex items-center justify-center gap-3">
                          <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                          <span>Authorizing...</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2">
                          <span>Initialize Session</span>
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </div>
                      )}
                    </button>
                  </form>

                  <div className="relative my-8 flex items-center justify-center relative z-10">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/5"></div></div>
                    <span className="relative px-3 text-[9px] text-zinc-500 font-black uppercase tracking-[0.2em] bg-[#080809]">Or Quick Demo Access</span>
                  </div>

                  <div className="flex gap-4 mb-4 relative z-10">
                    <button
                      type="button"
                      onClick={() => triggerQuickDemoLogin("admin@demo.com", "admin123", "Admin")}
                      disabled={isSubmitting}
                      className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest text-zinc-300 hover:text-white hover:bg-white/10 hover:border-indigo-500/30 active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50"
                    >
                      Admin Demo
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerQuickDemoLogin("employee@demo.com", "employee123", "Employee")}
                      disabled={isSubmitting}
                      className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-widest text-zinc-300 hover:text-white hover:bg-white/10 hover:border-purple-500/30 active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50"
                    >
                      Staff Demo
                    </button>
                  </div>
                  
                  <div className="mt-10 pt-8 border-t border-white/5 flex justify-between items-center relative z-10">
                    <div className="flex items-center gap-3">
                       <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]" />
                       <span className="text-[9px] text-zinc-500 font-black uppercase tracking-widest">System Nominal</span>
                    </div>
                    <span className="text-[9px] text-zinc-600 font-bold">SSL_ENCRYPTED_v2.4</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-28 border-y border-white/5 bg-zinc-950/40 relative overflow-hidden">
        {/* Subtle dot overlay on stats */}
        <div className="absolute inset-0 bg-dot-grid opacity-35 pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.03),transparent_70%)] pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial="initial"
            whileInView="visible"
            viewport={{ once: true, margin: "-120px" }}
            variants={{
              initial: {},
              visible: {
                transition: { staggerChildren: 0.1 }
              }
            }}
            className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-12"
          >
            {[
              { label: "Active Enterprises", val: "500+" },
              { label: "Uptime Guaranteed", val: "99.99%" },
              { label: "Data Throughput", val: "2.4PB" },
              { label: "Daily Ops", val: "1.2M" }
            ].map((stat, i) => (
              <motion.div 
                key={i}
                variants={{
                  initial: { opacity: 0, y: 25 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
                }}
                className="text-center group relative p-8 rounded-3xl bg-white/[0.01] border border-white/[0.03] backdrop-blur-md hover:bg-white/[0.02] hover:border-white/[0.08] transition-all duration-500 hover:shadow-[0_0_30px_rgba(99,102,241,0.04)]"
              >
                <div className="text-4xl md:text-5xl lg:text-6xl font-black mb-2 text-white tracking-tight group-hover:text-gradient transition-all duration-500">
                  <AnimatedCounter value={stat.val} />
                </div>
                <div className="text-[10px] uppercase tracking-[0.3em] text-zinc-500 font-black group-hover:text-zinc-400 transition-colors duration-300">{stat.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Solutions Section */}
      <section id="solutions" className="py-40 bg-[#020203] relative overflow-hidden">
        {/* Subtle glow behind solutions header */}
        <div className="absolute top-1/4 left-1/4 w-[50%] h-[30%] bg-indigo-600/5 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl mb-24">
            <h2 className="text-4xl md:text-6xl font-black mb-8 tracking-tighter">Unified Module <br />Architecture.</h2>
            <p className="text-zinc-500 text-lg font-medium leading-relaxed">
              Break down organizational silos. Our modular ecosystem is built on a single source of truth, 
              ensuring real-time synchronization across every business vertical.
            </p>
          </div>

          <motion.div 
            initial="initial"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              initial: {},
              visible: {
                transition: { staggerChildren: 0.08 }
              }
            }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {modules.map((mod, i) => (
              <motion.div
                key={i}
                variants={{
                  initial: { opacity: 0, y: 25 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
                }}
                className="group p-10 rounded-[2.5rem] bg-zinc-900/10 border border-white/5 hover:border-indigo-500/20 hover:bg-zinc-900/30 transition-all duration-500 hover:-translate-y-2 relative overflow-hidden glass-premium-glow hover:shadow-[0_20px_50px_rgba(99,102,241,0.08)] cursor-pointer"
              >
                <div className="absolute inset-0 bg-dot-grid-fine opacity-0 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none" />
                <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
                  <mod.icon className="w-24 h-24" />
                </div>
                <div className={`w-14 h-14 rounded-2xl ${mod.color} flex items-center justify-center mb-8 shadow-lg group-hover:scale-110 transition-transform duration-500`}>
                  <mod.icon className="w-7 h-7" />
                </div>
                <h3 className="text-2xl font-black mb-4 text-white/90 group-hover:text-white transition-colors duration-300">{mod.title}</h3>
                <p className="text-zinc-500 text-sm leading-relaxed font-medium mb-8 line-clamp-2">{mod.desc}</p>
                <Link href="#" className="inline-flex items-center text-[10px] font-black uppercase tracking-widest text-zinc-500 group-hover:text-indigo-400 transition-colors duration-300">
                  Explore Integration <ChevronRight className="ml-2 w-3 h-3 group-hover:translate-x-1 transition-transform duration-300" />
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-40 bg-[#040405] relative overflow-hidden bg-grid-lines bg-dot-grid-fine">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.08),transparent_70%)] pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid lg:grid-cols-2 gap-24 items-center">
            <div>
              <h2 className="text-4xl md:text-6xl font-black mb-12 leading-[0.95] tracking-tighter">Engineered for <br />Infinite Scale.</h2>
              <motion.div 
                initial="initial"
                whileInView="visible"
                viewport={{ once: true, margin: "-100px" }}
                variants={{
                  initial: {},
                  visible: {
                    transition: { staggerChildren: 0.1 }
                  }
                }}
                className="space-y-12"
              >
                {[
                  { title: "Autonomous Intelligence", desc: "Predictive modeling and anomaly detection built into the core kernel.", icon: Cpu },
                  { title: "Fortified Security", desc: "End-to-end encryption with granular RBAC and multi-region failover.", icon: ShieldCheck },
                  { title: "Cloud Native Core", desc: "Microservices architecture designed for sub-millisecond response times.", icon: Layers },
                  { title: "High Velocity Ops", desc: "Optimized for extreme throughput and global consistency.", icon: Zap }
                ].map((feat, i) => (
                  <motion.div 
                    key={i}
                    variants={{
                      initial: { opacity: 0, x: -20 },
                      visible: { opacity: 1, x: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
                    }}
                    className="flex gap-8 group cursor-pointer"
                  >
                    <div className="shrink-0 w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center border border-white/10 group-hover:border-indigo-500/50 group-hover:bg-indigo-500/5 transition-all duration-300 shadow-inner group-hover:scale-105">
                      <feat.icon className="w-8 h-8 text-indigo-400" />
                    </div>
                    <div>
                      <h4 className="text-xl font-black mb-2 text-white/90 group-hover:text-indigo-300 transition-colors duration-300">{feat.title}</h4>
                      <p className="text-zinc-500 text-sm leading-relaxed font-medium">{feat.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            </div>
            <motion.div 
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="relative aspect-square lg:aspect-auto lg:h-[700px] rounded-[4rem] bg-gradient-to-br from-indigo-950/30 to-zinc-950/80 border border-white/10 overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.6)] group/mockup backdrop-blur-2xl glass-premium"
            >
               {/* Advanced Dashboard Mockup */}
               <div className="absolute inset-0 p-10 flex flex-col gap-8">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                      <div className="w-3 h-3 rounded-full bg-rose-500/40" />
                      <div className="w-3 h-3 rounded-full bg-amber-500/40" />
                      <div className="w-3 h-3 rounded-full bg-emerald-500/40" />
                    </div>
                    <div className="px-4 py-1.5 bg-white/5 rounded-full border border-white/10 text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500">
                      Network Status: Optimized
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-6">
                    {[1, 2, 3].map((j) => (
                      <div key={j} className="h-32 rounded-3xl bg-white/[0.02] border border-white/5 p-6 flex flex-col justify-between hover:border-indigo-500/30 hover:bg-white/[0.04] transition-all duration-300">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/20" />
                        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            whileInView={{ width: "70%" }}
                            transition={{ duration: 1.2, ease: "easeOut" }}
                            className="h-full bg-indigo-500/50"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex-1 bg-black/60 backdrop-blur-md rounded-[3rem] border border-white/5 p-10 relative overflow-hidden shadow-inner">
                    <div className="flex justify-between items-end mb-12">
                      <div>
                        <h5 className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em] mb-2">Resource Utilization</h5>
                        <div className="text-4xl font-black">94.2%</div>
                      </div>
                      <div className="flex gap-2 h-12 items-end">
                        {[40, 70, 45, 90, 65, 80].map((h, i) => (
                          <div key={i} className="w-2 bg-indigo-500/40 rounded-t-full" style={{ height: `${h}%` }} />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-8">
                      {[
                        { label: "Compute Engine", val: "88%", color: "bg-indigo-500" },
                        { label: "Memory Pipeline", val: "62%", color: "bg-emerald-500" },
                        { label: "Network Bandwidth", val: "91%", color: "bg-purple-500" }
                      ].map((item, i) => (
                        <div key={i} className="space-y-3">
                          <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-zinc-600">
                            <span>{item.label}</span>
                            <span>{item.val}</span>
                          </div>
                          <div className="h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
                            <motion.div 
                              initial={{ width: 0 }}
                              whileInView={{ width: item.val }}
                              transition={{ duration: 1.5, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
                              className={`h-full ${item.color} shadow-[0_0_15px_rgba(99,102,241,0.5)]`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Floating Status Card */}
                    <motion.div 
                      animate={{ y: [0, -10, 0] }}
                      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                      className="absolute bottom-8 right-8 p-6 glass-premium-glow rounded-3xl border border-white/10 shadow-2xl"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/20">
                          <ShieldCheck className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div>
                          <div className="text-[10px] font-black text-white uppercase tracking-widest">Active Shield</div>
                          <div className="text-[9px] text-zinc-500 font-bold uppercase">No threats detected</div>
                        </div>
                      </div>
                    </motion.div>
                  </div>
               </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-40 bg-[#020203] relative overflow-hidden">
        <div className="absolute top-1/2 left-1/3 w-[40%] h-[40%] bg-indigo-600/5 blur-[120px] rounded-full pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-32">
             <h2 className="text-4xl md:text-6xl font-black mb-6 tracking-tighter">Global Trust.</h2>
             <p className="text-zinc-500 uppercase tracking-[0.4em] text-[10px] font-black mb-16">Validating the Enterprise Standard</p>
             
             <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-12 opacity-25 grayscale hover:grayscale-0 transition-all duration-700 mb-32">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center justify-center h-12 group">
                  <div className="w-24 h-6 bg-white/20 rounded-full group-hover:bg-indigo-500 transition-colors" />
                </div>
              ))}
            </div>

            <motion.div 
              initial="initial"
              whileInView="visible"
              viewport={{ once: true, margin: "-100px" }}
              variants={{
                initial: {},
                visible: {
                  transition: { staggerChildren: 0.1 }
                }
              }}
              className="grid md:grid-cols-2 gap-12 text-left"
            >
              {[
                {
                  quote: "Intelicore transformed our operational mess into a streamlined engine of efficiency. The ROI was visible within the first quarter.",
                  author: "Sarah Chen",
                  role: "COO, NexGen Logistics"
                },
                {
                  quote: "The level of customization and the intuitive nature of the project module is unmatched. Our engineers actually enjoy using it.",
                  author: "David Miller",
                  role: "Director of Engineering, CloudScale"
                }
              ].map((t, i) => (
                <motion.div 
                  key={i}
                  variants={{
                    initial: { opacity: 0, y: 30 },
                    visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
                  }}
                  className="p-12 rounded-[3rem] bg-zinc-900/10 border border-white/5 hover:border-indigo-500/20 hover:bg-zinc-900/20 transition-all duration-500 relative overflow-hidden group/testi glass-premium-glow hover:shadow-[0_20px_40px_rgba(99,102,241,0.05)] cursor-pointer"
                >
                  <div className="text-6xl font-serif text-indigo-500 absolute top-8 right-12 opacity-10 group-hover:opacity-20 transition-opacity italic">"</div>
                  <p className="text-2xl text-zinc-300 font-medium mb-12 relative z-10 leading-relaxed italic">
                    {t.quote}
                  </p>
                  <div className="flex items-center gap-5 relative z-10">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-white/10 group-hover/testi:scale-105 transition-transform duration-300" />
                    <div>
                      <div className="font-black text-white text-lg">{t.author}</div>
                      <div className="text-[10px] uppercase tracking-widest text-zinc-650 font-black">{t.role}</div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Resources Section */}
      <section id="resources" className="py-40 bg-[#040405] relative overflow-hidden">
        <div className="absolute inset-0 bg-dot-grid opacity-25 pointer-events-none" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex flex-col md:flex-row justify-between items-end mb-24 gap-12">
            <div className="max-w-2xl">
              <h2 className="text-4xl md:text-6xl font-black mb-8 tracking-tighter">Strategic Intelligence.</h2>
              <p className="text-zinc-500 text-lg font-medium">Insights and best practices for modernizing global operations.</p>
            </div>
            <Link href="#" className="group inline-flex items-center text-[10px] font-black uppercase tracking-widest text-indigo-400 hover:text-white transition-colors">
              Access All Data <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1.5 transition-transform duration-300" />
            </Link>
          </div>
          
          <motion.div 
            initial="initial"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              initial: {},
              visible: {
                transition: { staggerChildren: 0.1 }
              }
            }}
            className="grid md:grid-cols-3 gap-10"
          >
            {[
              { title: "The Future of AI in ERP Systems", category: "Trends", date: "May 10, 2026" },
              { title: "Optimizing Multi-Tenant Architectures", category: "Technical", date: "May 08, 2026" },
              { title: "Scaling HR Operations with Odoo", category: "Case Study", date: "May 05, 2026" }
            ].map((post, i) => (
              <motion.div 
                key={i} 
                variants={{
                  initial: { opacity: 0, y: 30 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
                }}
                className="group cursor-pointer"
              >
                <div className="aspect-[16/10] bg-zinc-900/60 rounded-[2.5rem] mb-8 overflow-hidden border border-white/5 group-hover:border-indigo-500/20 transition-all duration-500 relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 to-transparent group-hover:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center">
                       <ArrowRight className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 text-[9px] uppercase tracking-[0.2em] font-black text-indigo-500 mb-4">
                  <span>{post.category}</span>
                  <span className="text-zinc-800">•</span>
                  <span className="text-zinc-655">{post.date}</span>
                </div>
                <h3 className="text-2xl font-black text-white/90 group-hover:text-indigo-300 transition-colors duration-300 leading-tight mb-4">{post.title}</h3>
                <p className="text-zinc-555 text-sm font-medium line-clamp-2">Exploring the intersections of machine learning and organizational efficiency in the modern era.</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-40 bg-[#020203] relative overflow-hidden">
        <div className="absolute top-1/3 right-1/4 w-[45%] h-[45%] bg-emerald-500/5 blur-[120px] rounded-full pointer-events-none animate-float-blob-2" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-32">
            <h2 className="text-4xl md:text-6xl font-black mb-8 tracking-tighter">Scalable Investment.</h2>
            <p className="text-zinc-500 text-lg font-medium max-w-2xl mx-auto">Precision pricing for every stage of organizational growth.</p>
          </div>
          
          <motion.div 
            initial="initial"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={{
              initial: {},
              visible: {
                transition: { staggerChildren: 0.1 }
              }
            }}
            className="grid md:grid-cols-3 gap-10 items-center"
          >
            {[
              { name: "Sovereign Starter", price: "$49", features: ["10 Users", "Core Modules", "Standard Security", "Email Support"], desc: "Ideal for growing startups." },
              { name: "Executive Suite", price: "$149", features: ["50 Users", "Full Ecosystem", "Advanced Analytics", "Priority Support"], popular: true, desc: "For established enterprises." },
              { name: "Infinite Scale", price: "Custom", features: ["Unlimited Users", "Deep Integration", "Dedicated Success", "24/7 Global Support"], desc: "Bespoke global solutions." }
            ].map((plan, i) => (
              <motion.div 
                key={i} 
                variants={{
                  initial: { opacity: 0, y: 35 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }
                }}
                className={`p-12 rounded-[3.5rem] border transition-all duration-500 group relative glass-premium-glow ${plan.popular ? "bg-indigo-600/90 border-indigo-400 py-16 scale-105 shadow-[0_0_80px_rgba(79,70,229,0.35)] backdrop-blur-xl" : "bg-zinc-900/10 border-white/5 hover:border-indigo-500/20"}`}
              >
                {plan.popular && (
                  <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-white text-indigo-600 text-[10px] font-black uppercase tracking-[0.3em] px-6 py-2 rounded-full shadow-xl">
                    Most Deployed
                  </div>
                )}
                <h3 className={`text-2xl font-black mb-2 ${plan.popular ? "text-white" : "text-zinc-300"}`}>{plan.name}</h3>
                <p className={`text-[11px] font-bold uppercase tracking-widest mb-10 ${plan.popular ? "text-indigo-200" : "text-zinc-500"}`}>{plan.desc}</p>
                <div className="text-5xl font-black mb-12 flex items-baseline gap-1">
                  {plan.price}<span className={`text-[10px] font-black uppercase tracking-widest ${plan.popular ? "text-indigo-200" : "text-zinc-650"}`}>/month</span>
                </div>
                <ul className="space-y-5 mb-12">
                  {plan.features.map((f, j) => (
                    <li key={j} className="flex items-center gap-4 text-xs font-black uppercase tracking-widest hover:translate-x-0.5 transition-transform duration-300">
                      <ShieldCheck className={`w-4 h-4 ${plan.popular ? "text-white/40" : "text-indigo-500/40"}`} /> 
                      <span className={plan.popular ? "text-white" : "text-zinc-500"}>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/register-company" className={`block w-full py-5 rounded-3xl text-center text-[10px] font-black uppercase tracking-[0.2em] transition-all duration-300 cursor-pointer ${plan.popular ? "bg-white text-indigo-600 hover:scale-[1.03] shadow-lg active:scale-98" : "bg-white/5 text-white hover:bg-indigo-500/20 hover:border-indigo-500/30 border border-white/5 active:scale-98"}`}>
                  Initialize Deployment
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-40 relative overflow-hidden">
        {/* Background gradient mesh behind CTA */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[75%] h-[75%] bg-indigo-600/5 blur-[120px] pointer-events-none rounded-full" />
        
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="relative p-16 md:p-32 rounded-[4rem] bg-[#080809]/95 border border-white/5 overflow-hidden text-center group glass-premium-glow hover:border-indigo-500/10 transition-all duration-700 shadow-2xl"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.15),transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
            <div className="relative z-10">
              <h2 className="text-5xl md:text-8xl font-black text-white mb-10 tracking-tighter leading-[0.9]">Start Your <br />Deployment.</h2>
              <p className="text-zinc-500 text-xl font-medium mb-16 max-w-xl mx-auto">
                Join 500+ global enterprises that have unified their operations with Intelicore. 
                Full access for 14 days. No commitment required.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                <Link
                  href="/register-company"
                  className="group relative w-full sm:w-auto h-20 px-12 rounded-full bg-white text-black font-black text-sm uppercase tracking-widest flex items-center justify-center hover:scale-105 active:scale-95 transition-all duration-300 shadow-lg hover:shadow-white/10 cursor-pointer"
                >
                  Start Trial
                  <ArrowRight className="ml-3 w-5 h-5 group-hover:translate-x-1.5 transition-transform duration-300" />
                </Link>
                <Link
                  href="#"
                  className="w-full sm:w-auto h-20 px-12 rounded-full border border-white/10 text-white font-black text-sm uppercase tracking-widest flex items-center justify-center hover:bg-white/5 hover:border-white/20 active:scale-98 transition-all duration-300 cursor-pointer"
                >
                  Contact HQ
                </Link>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
}
