'use client';

import React, { useState, useEffect } from 'react';
import api from '@/lib/api';

interface OnboardingWizardProps {
  onComplete: () => void;
}

export default function OnboardingWizard({ onComplete }: OnboardingWizardProps) {
  const [steps, setSteps] = useState([
    { id: 'dept', title: 'Add first department', completed: false, description: 'Organize your workspace by creating functional units.' },
    { id: 'emp', title: 'Onboard an employee', completed: false, description: 'Add your first team member to the platform.' },
    { id: 'settings', title: 'Verify company settings', completed: false, description: 'Confirm your industry, size, and timezone.' },
  ]);

  const [isClosing, setIsClosing] = useState(false);

  const handleCompleteOnboarding = async () => {
    try {
      await api.post('/companies/onboarding/complete');
      localStorage.setItem('onboarding_completed', 'true');
      setIsClosing(true);
      setTimeout(onComplete, 500);
    } catch (error) {
      console.error('Failed to complete onboarding', error);
    }
  };

  const allCompleted = steps.every(s => s.completed);

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center p-6 ${isClosing ? 'animate-out fade-out duration-500' : 'animate-in fade-in duration-500'}`}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md"></div>
      
      <div className="relative w-full max-w-2xl bg-zinc-900 border border-white/10 rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col md:flex-row">
        {/* Left Side - Visual */}
        <div className="w-full md:w-1/3 bg-gradient-to-br from-blue-600 to-indigo-700 p-10 flex flex-col justify-between overflow-hidden relative">
          <div className="absolute top-[-20%] right-[-20%] w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
          <div className="relative z-10">
            <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6 backdrop-blur-md">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            </div>
            <h2 className="text-3xl font-black text-white leading-tight">Welcome to Intelicore</h2>
          </div>
          <p className="text-blue-100 text-sm font-light relative z-10">Let's get your organization up and running in minutes.</p>
        </div>

        {/* Right Side - Steps */}
        <div className="w-full md:w-2/3 p-10 md:p-12 flex flex-col">
          <div className="mb-8">
            <h3 className="text-xl font-bold text-white mb-2">Quick Start Guide</h3>
            <p className="text-zinc-500 text-sm">Complete these steps to unlock the full potential of your ERP.</p>
          </div>

          <div className="space-y-6 flex-1">
            {steps.map((step, index) => (
              <div key={step.id} className="group relative flex gap-4 items-start cursor-pointer" onClick={() => {
                const newSteps = [...steps];
                newSteps[index].completed = !newSteps[index].completed;
                setSteps(newSteps);
              }}>
                <div className={`mt-1 flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${step.completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-zinc-700 text-transparent group-hover:border-zinc-500'}`}>
                   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                </div>
                <div>
                  <h4 className={`text-sm font-bold transition-colors ${step.completed ? 'text-zinc-400 line-through' : 'text-white'}`}>{step.title}</h4>
                  <p className="text-xs text-zinc-500 mt-1 font-light leading-relaxed">{step.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 pt-8 border-t border-white/5 flex flex-col gap-4">
             <button
               disabled={!allCompleted}
               onClick={handleCompleteOnboarding}
               className={`w-full py-4 rounded-2xl font-bold text-sm transition-all shadow-lg ${allCompleted ? 'bg-white text-black hover:bg-zinc-200' : 'bg-zinc-800 text-zinc-600 cursor-not-allowed shadow-none'}`}
             >
               Complete Onboarding
             </button>
             <button onClick={() => { setIsClosing(true); setTimeout(onComplete, 500); }} className="text-xs text-zinc-600 hover:text-zinc-400 font-medium transition-colors">
               Skip for now, I'll do this later
             </button>
          </div>
        </div>
      </div>
    </div>
  );
}
