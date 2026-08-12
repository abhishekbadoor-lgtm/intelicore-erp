'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LogoutButton({ 
  className, 
  style, 
  children 
}: { 
  className?: string; 
  style?: React.CSSProperties; 
  children?: React.ReactNode 
}) {
  const [showModal, setShowModal] = useState(false);
  const router = useRouter();

  const handleLogout = () => {
    localStorage.clear();
    router.push('/');
  };

  const defaultStyle: React.CSSProperties = {
    width: '100%', padding: '12px', borderRadius: 12, background: 'rgba(239,68,68,0.05)', 
    color: '#f87171', fontSize: 13, border: '1px solid rgba(239,68,68,0.1)', 
    cursor: 'pointer', fontWeight: 600, transition: 'all 0.2s'
  };

  return (
    <>
      <button
        className={className}
        style={style || defaultStyle}
        onClick={() => setShowModal(true)}
        onMouseEnter={(e) => {
          if (!style) e.currentTarget.style.background = 'rgba(239,68,68,0.1)';
        }}
        onMouseLeave={(e) => {
          if (!style) e.currentTarget.style.background = 'rgba(239,68,68,0.05)';
        }}
      >
        {children || "Sign Out"}
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-['Inter']">
          <div className="bg-[#0f0f13] border border-red-500/20 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl shadow-red-500/10">
            <div className="p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-6 border border-red-500/20">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-white mb-3 tracking-tight">Sign Out</h3>
              <p className="text-sm text-slate-400 leading-relaxed font-medium">
                Are you sure you want to securely log out of InteliCore? You will need to re-enter your credentials to access your workspace.
              </p>
            </div>
            
            <div className="grid grid-cols-2 gap-4 p-6 bg-white/[0.02] border-t border-white/5">
              <button 
                onClick={() => setShowModal(false)} 
                className="px-4 py-3 rounded-xl font-bold text-slate-300 bg-white/5 hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={handleLogout} 
                className="px-4 py-3 rounded-xl font-bold bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-500/20 transition-all flex items-center justify-center gap-2"
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
