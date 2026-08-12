"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertOctagon, Info, X } from 'lucide-react';

interface AlertState {
  message: string;
  type: 'success' | 'error' | 'info';
  title?: string;
}

interface AlertContextType {
  showAlert: (type: 'success' | 'error' | 'info', message: string, title?: string) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

const detectAlertType = (msg: string): 'success' | 'error' | 'info' => {
  const m = msg.toLowerCase();
  if (
    m.includes('success') || 
    m.includes('successfully') || 
    m.includes('done') || 
    m.includes('created') || 
    m.includes('saved') || 
    m.includes('updated') || 
    m.includes('synced') || 
    m.includes('pulled') ||
    m.includes('generated')
  ) {
    return 'success';
  }
  if (
    m.includes('error') || 
    m.includes('fail') || 
    m.includes('failed') || 
    m.includes('invalid') || 
    m.includes('cannot') || 
    m.includes('not authorized') || 
    m.includes('unauthorized') || 
    m.includes('forbidden') || 
    m.includes('restricted') || 
    m.includes('denied') || 
    m.includes('no such') || 
    m.includes('not found') ||
    m.includes('unable')
  ) {
    return 'error';
  }
  return 'info';
};

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alert, setAlert] = useState<AlertState | null>(null);

  const showAlert = useCallback((type: 'success' | 'error' | 'info', message: string, title?: string) => {
    setAlert({ type, message, title });
  }, []);

  const hideAlert = useCallback(() => {
    setAlert(null);
  }, []);

  // Intercept standard window.alert
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const originalAlert = window.alert;
      window.alert = (message: string) => {
        // Log to console so developer can see it
        console.log(`[ERP Alert Intercepted]: ${message}`);
        
        // Detect type based on keywords
        const detectedType = detectAlertType(message);
        
        // Map types to premium titles
        let title = 'System Alert';
        if (detectedType === 'success') title = 'Action Completed';
        if (detectedType === 'error') title = 'Request Failed';
        
        showAlert(detectedType, message, title);
      };

      return () => {
        window.alert = originalAlert;
      };
    }
  }, [showAlert]);

  // Handle escape key to dismiss alert
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hideAlert();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hideAlert]);

  // Color theme config for alert boxes
  const config = {
    success: {
      accent: '#10b981',
      bgGlow: 'rgba(16, 185, 129, 0.15)',
      border: 'rgba(16, 185, 129, 0.3)',
      icon: <CheckCircle2 className="w-12 h-12 text-[#10b981] drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]" />,
      defaultTitle: 'Action Successful'
    },
    error: {
      accent: '#f43f5e',
      bgGlow: 'rgba(244, 63, 94, 0.15)',
      border: 'rgba(244, 63, 94, 0.3)',
      icon: <AlertOctagon className="w-12 h-12 text-[#f43f5e] drop-shadow-[0_0_8px_rgba(244,63,94,0.5)]" />,
      defaultTitle: 'System Alert'
    },
    info: {
      accent: '#6366f1',
      bgGlow: 'rgba(99, 102, 241, 0.15)',
      border: 'rgba(99, 102, 241, 0.3)',
      icon: <Info className="w-12 h-12 text-[#6366f1] drop-shadow-[0_0_8px_rgba(99,102,241,0.5)]" />,
      defaultTitle: 'Notification'
    }
  };

  const activeConfig = alert ? config[alert.type] : config.info;

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}
      
      <AnimatePresence>
        {alert && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            {/* Dark premium backdrop blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={hideAlert}
              className="absolute inset-0 bg-black/70 backdrop-blur-md"
            />
            
            {/* Custom Alert Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 15 }}
              animate={{ 
                opacity: 1, 
                scale: 1, 
                y: 0,
                transition: { type: 'spring', damping: 25, stiffness: 350 }
              }}
              exit={{ 
                opacity: 0, 
                scale: 0.95, 
                y: 10,
                transition: { duration: 0.15 }
              }}
              style={{
                background: '#090a0f',
                boxShadow: `0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px ${activeConfig.bgGlow}`,
                borderColor: activeConfig.border,
              }}
              className="relative w-full max-w-[420px] rounded-3xl border p-8 overflow-hidden z-10 flex flex-col items-center text-center font-sans"
            >
              {/* Subtle top background ambient light */}
              <div 
                style={{ background: `radial-gradient(circle, ${activeConfig.bgGlow} 0%, transparent 70%)` }}
                className="absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-64 pointer-events-none rounded-full"
              />

              {/* Close Button */}
              <button 
                onClick={hideAlert}
                className="absolute top-5 right-5 text-zinc-500 hover:text-white transition-colors p-1 rounded-full hover:bg-white/5"
              >
                <X size={18} />
              </button>

              {/* Icon */}
              <div className="mb-6 flex justify-center mt-2">
                {activeConfig.icon}
              </div>

              {/* Title */}
              <h3 className="text-xl font-black text-white leading-tight mb-2 tracking-tight uppercase">
                {alert.title || activeConfig.defaultTitle}
              </h3>

              {/* Message */}
              <p className="text-sm text-zinc-400 font-medium leading-relaxed px-4 mb-8">
                {alert.message}
              </p>

              {/* Premium Acknowledge Button */}
              <button
                onClick={hideAlert}
                style={{
                  background: activeConfig.accent,
                  boxShadow: `0 4px 14px ${activeConfig.bgGlow}`,
                }}
                className="w-full py-4 rounded-2xl text-white font-black text-xs uppercase tracking-[0.2em] transition-all hover:brightness-110 active:scale-[0.98] shadow-lg cursor-pointer"
              >
                Acknowledge
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AlertContext.Provider>
  );
};

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (context === undefined) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
};
