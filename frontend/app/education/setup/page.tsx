"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { School, GraduationCap, AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import api from "@/lib/api";

export default function EducationSetupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedType, setSelectedType] = useState<"school" | "college" | null>(null);

  useEffect(() => {
    const checkProfile = async () => {
      try {
        const res = await api.get("/education/profile");
        if (res.data && res.data.configured) {
          router.push("/education/dashboard");
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error("EducationSetupPage: Failed to load profile", err);
        setLoading(false);
      }
    };
    checkProfile();
  }, [router]);

  const handleSelect = (type: "school" | "college") => {
    setSelectedType(type);
    setShowConfirmModal(true);
  };

  const handleConfirm = async () => {
    if (!selectedType) return;
    setSubmitting(true);
    try {
      await api.post("/education/profile", {
        institution_type: selectedType,
        institution_name: localStorage.getItem("company_name") || "Educational Institution"
      });
      router.push("/education/dashboard");
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to set up institution profile.");
      setSubmitting(false);
      setShowConfirmModal(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-[#e2e8f0] flex flex-col items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Background decoration orbs */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-600/5 rounded-full blur-[140px] pointer-events-none" />

      {/* Main card */}
      <div className="w-full max-w-4xl glass-premium rounded-[2.5rem] border border-white/10 p-12 relative z-10 shadow-2xl">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 mb-4 bg-indigo-500/10 border border-indigo-500/20 px-4 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse shadow-[0_0_8px_#6366f1]" />
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Workspace Onboarding</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter mb-4 bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
            Set Up Your Institution
          </h1>
          <p className="text-zinc-500 text-sm font-medium tracking-wide max-w-lg mx-auto">
            Choose your organization archetype to provision the correct databases, endpoints, and curriculum structures.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Card 1: School */}
          <div className="glass rounded-3xl p-8 border border-white/5 flex flex-col justify-between hover:border-indigo-500/30 hover:bg-white/[0.03] transition-all duration-300 group">
            <div>
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 mb-6 group-hover:scale-110 group-hover:border-indigo-500/30 transition-all">
                <School className="w-8 h-8 text-indigo-400" />
              </div>
              <h3 className="text-2xl font-black text-white mb-2">School</h3>
              <p className="text-zinc-400 text-sm leading-relaxed mb-6 font-medium">
                For primary and secondary schools. Organize your curriculum by classes, sections, and subjects.
              </p>
              
              <ul className="space-y-3 mb-8">
                {["Create classes and sections", "Add subjects per class", "Assign teachers to subjects", "Class teacher assignment"].map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-zinc-500">
                    <span className="text-indigo-500 font-bold">✓</span> {f}
                  </li>
                ))}
              </ul>
            </div>
            
            <button
              onClick={() => handleSelect("school")}
              className="w-full h-14 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition-all"
            >
              Select School <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Card 2: College */}
          <div className="glass rounded-3xl p-8 border border-white/5 flex flex-col justify-between hover:border-emerald-500/30 hover:bg-white/[0.03] transition-all duration-300 group">
            <div>
              <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center border border-white/10 mb-6 group-hover:scale-110 group-hover:border-emerald-500/30 transition-all">
                <GraduationCap className="w-8 h-8 text-emerald-400" />
              </div>
              <h3 className="text-2xl font-black text-white mb-2">College / University</h3>
              <p className="text-zinc-400 text-sm leading-relaxed mb-6 font-medium">
                For higher education institutes. Organize departments, semesters, and complex credit courses.
              </p>
              
              <ul className="space-y-3 mb-8">
                {["Create academic departments", "Add semesters per department", "Add subjects per semester", "Assign faculty to subjects"].map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-zinc-500">
                    <span className="text-emerald-500 font-bold">✓</span> {f}
                  </li>
                ))}
              </ul>
            </div>
            
            <button
              onClick={() => handleSelect("college")}
              className="w-full h-14 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition-all"
            >
              Select College <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#0f0f13] border border-white/10 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl p-8 text-center relative">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto mb-6 border border-amber-500/20">
              <AlertTriangle className="w-8 h-8" />
            </div>
            
            <h3 className="text-2xl font-black text-white mb-3">Initialize Archetype?</h3>
            <p className="text-sm text-zinc-400 leading-relaxed font-medium mb-8">
              You are configuring this workspace as a <strong className="text-white capitalize">{selectedType}</strong>. 
              This decision is write-locked and <strong className="text-amber-500">cannot be changed</strong> later.
            </p>
            
            <div className="flex gap-4">
              <button
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-zinc-400 bg-white/5 hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={handleConfirm}
                className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest bg-indigo-600 text-white hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/20"
              >
                {submitting ? "Configuring..." : "Confirm & Setup"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
