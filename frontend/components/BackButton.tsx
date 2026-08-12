"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";

export default function BackButton() {
  const router = useRouter();
  const pathname = usePathname();
  const isVisible = pathname !== "/" && !pathname.startsWith("/dashboard");

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  if (!isVisible) return null;

  const handleLogout = () => {
    localStorage.clear();
    router.push("/");
  };

  const handleBack = () => {
    const isRegisterPage = pathname === "/register" || pathname === "/register-company";
    const isLoginPage = pathname === "/login";
    const isAdminPage = pathname.startsWith("/admin");
    const isLoggedIn = typeof window !== 'undefined' ? !!localStorage.getItem('token') : false;

    if (isRegisterPage) {
      router.push("/");
    } else if (isLoginPage || isAdminPage) {
      if (isLoggedIn) {
        setShowLogoutModal(true);
      } else {
        router.push("/");
      }
    } else {
      // Restore standard back behavior for internal app pages
      router.back();
    }
  };

  // Determine if we should offset for the sidebar
  const sidebarRoutes = ["/dashboard", "/inventory", "/sales", "/hr", "/finance", "/communication", "/documents", "/projects"];
  const hasSidebar = sidebarRoutes.some(route => pathname.startsWith(route));

  return (
    <>
      <div 
        className={`fixed top-6 z-[60] transition-all duration-300 ease-in-out ${
          hasSidebar ? "left-[260px]" : "left-8"
        }`}
      >
        <button
          onClick={handleBack}
          className="group flex items-center gap-2 rounded-xl border border-white/10 border-l-2 border-l-indigo-500 bg-[#090a0f]/80 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400 backdrop-blur-md transition-all duration-300 hover:border-indigo-500/40 hover:border-l-indigo-400 hover:bg-[#0e1017] hover:text-white hover:shadow-[0_4px_25px_rgba(99,102,241,0.15)] active:scale-95 cursor-pointer"
        >
          <svg 
            xmlns="http://www.w3.org/2000/svg" 
            width="14" 
            height="14" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="3" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            className="transition-transform group-hover:-translate-x-1"
          >
            <path d="m15 18-6-6 6-6"/>
          </svg>
          <span>Back</span>
        </button>
      </div>

      {showLogoutModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-['Inter']">
          <div className="bg-[#0f0f13] border border-red-500/20 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl shadow-red-500/10">
            <div className="p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-6 border border-red-500/20">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3 tracking-tight">Active Session</h3>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                You are currently signed in. Would you like to log out before returning to the home page?
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-4 p-6 bg-white/[0.02] border-t border-white/5">
              <button onClick={() => setShowLogoutModal(false)} className="px-4 py-3 rounded-xl font-bold text-slate-300 bg-white/5 hover:bg-white/10 transition-colors">
                Cancel
              </button>
              <button onClick={handleLogout} className="px-4 py-3 rounded-xl font-bold bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-500/20 transition-all">
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
