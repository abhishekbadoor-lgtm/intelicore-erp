"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import api from "@/lib/api";

import { useModuleAccess } from "@/lib/useModuleAccess";
import AccessRestrictedOverlay from "@/components/AccessRestrictedOverlay";

export default function EducationLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const { loading: subLoading, hasAccess, isPaused, moduleName } = useModuleAccess("education_module");

  useEffect(() => {
    if (pathname === "/education/setup") {
      setLoading(false);
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await api.get("/education/profile");
        if (res.data && res.data.configured) {
          setProfile(res.data);
        } else {
          router.push("/education/setup");
        }
      } catch (err) {
        console.error("EducationLayout: Failed to load profile", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [pathname, router]);

  if (pathname === "/education/setup") {
    return (
      <div style={{ position: "relative", minHeight: "100vh" }}>
        {subLoading ? (
          <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
            <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : !hasAccess ? (
          <AccessRestrictedOverlay moduleName={moduleName || "Education Module"} isPaused={isPaused} />
        ) : (
          children
        )}
      </div>
    );
  }

  if (loading || subLoading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const institutionType = profile?.institution_type || "school";
  const role = typeof window !== 'undefined' ? localStorage.getItem('role')?.toLowerCase() : null;
  const dashboardUrl = role === 'admin' || role === 'superadmin' ? '/dashboard/admin' : '/dashboard/employee';

  const isAdmin = role === "admin" || role === "superadmin";

  const navItems = institutionType === "college" 
    ? [
        { href: "/education/dashboard", label: "Dashboard", icon: "📊" },
        { href: "/education/college/departments", label: "Departments", icon: "🏛️" },
        { href: "/education/college/faculty", label: "Faculty Assignments", icon: "👨‍🏫" },
        ...(isAdmin ? [{ href: "/education/settings", label: "Settings", icon: "⚙️" }] : []),
      ]
    : [
        { href: "/education/dashboard", label: "Dashboard", icon: "📊" },
        { href: "/education/school/classes", label: "Classes", icon: "🏫" },
        { href: "/education/school/teachers", label: "Teacher Assignments", icon: "👨‍🏫" },
        ...(isAdmin ? [{ href: "/education/settings", label: "Settings", icon: "⚙️" }] : []),
      ];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0f1117", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      <aside style={{ width: 240, background: "linear-gradient(180deg, #1a1d2e 0%, #0f1117 100%)", borderRight: "1px solid rgba(99,102,241,0.2)", display: "flex", flexDirection: "column", padding: "0", flexShrink: 0 }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(99,102,241,0.15)" }}>
          <Link href="/education/dashboard" style={{ textDecoration: "none" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#818cf8", letterSpacing: "-0.5px" }}>⚡ InteliCore</div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, letterSpacing: "1px", textTransform: "uppercase" }}>
              {institutionType === "college" ? "College Module" : "School Module"}
            </div>
          </Link>
        </div>
        <nav style={{ flex: 1, padding: "16px 12px" }}>
          {navItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/education/dashboard" && pathname?.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} style={{ textDecoration: "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, marginBottom: 4, fontSize: 14, color: active ? "#e2e8f0" : "#94a3b8", background: active ? "rgba(99,102,241,0.15)" : "transparent", borderLeft: active ? "3px solid #818cf8" : "3px solid transparent" }}>
                  <span>{item.icon}</span>{item.label}
                </div>
              </Link>
            );
          })}
        </nav>
        <div style={{ padding: "16px 12px", borderTop: "1px solid rgba(99,102,241,0.15)" }}>
             <Link href={dashboardUrl} style={{ display: 'block', textAlign: "center", padding: "8px", borderRadius: 6, background: "rgba(99,102,241,0.1)", color: "#818cf8", fontSize: 12, textDecoration: "none", fontWeight: 500, marginBottom: 8 }}>Back to Dashboard</Link>
             <LogoutButton />
        </div>
      </aside>
      <main style={{ flex: 1, overflow: "auto", padding: 40, position: "relative" }}>
        {!hasAccess ? (
          <AccessRestrictedOverlay moduleName={moduleName || "Education Module"} isPaused={isPaused} />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
