"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";

export interface SubscriptionStatus {
  free_modules: string[];
  subscription: {
    status: string;
    plan_type: string;
    end_date: string | null;
    days_remaining: number;
    subscribed_modules: string[];
    billing_amount: number;
    trial_end_date: string | null;
    auto_renew: boolean;
  };
  module_statuses: Array<{
    module_key: string;
    name: string;
    tier: string;
    is_subscribed: boolean;
    is_enabled: boolean;
    is_free: boolean;
    price_monthly: number;
    price_yearly: number;
    category: string;
  }>;
  accessible_modules: string[];
  total_paid_modules: number;
  next_billing_date: string | null;
  can_access_module: Record<string, boolean>;
  previous_data_snapshots: Array<{
    module_key: string;
    record_counts: Record<string, number>;
    frozen_at: string | null;
  }>;
}

export function useModuleAccess(moduleKey: string) {
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [moduleName, setModuleName] = useState("");

  useEffect(() => {
    const checkAccess = async () => {
      // SuperAdmin bypasses checks
      const userRole = typeof window !== 'undefined' ? localStorage.getItem("role") : null;
      if (userRole === "SuperAdmin") {
        setHasAccess(true);
        setLoading(false);
        return;
      }

      try {
        const res = await api.get<SubscriptionStatus>("/subscription/status");
        const data = res.data;
        
        const modInfo = data.module_statuses.find(m => m.module_key === moduleKey);
        if (modInfo) {
          setModuleName(modInfo.name);
          
          if (modInfo.is_free) {
            setHasAccess(true);
            setIsPaused(false);
          } else {
            if (!modInfo.is_subscribed) {
              setHasAccess(false);
              setIsPaused(false);
            } else if (!modInfo.is_enabled) {
              setHasAccess(false);
              setIsPaused(true);
            } else {
              setHasAccess(true);
              setIsPaused(false);
            }
          }
        } else {
          const allowed = data.can_access_module[moduleKey] ?? false;
          setHasAccess(allowed);
        }
      } catch (err) {
        console.error("Failed to fetch module access status", err);
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [moduleKey]);

  return { loading, hasAccess, isPaused, moduleName };
}
