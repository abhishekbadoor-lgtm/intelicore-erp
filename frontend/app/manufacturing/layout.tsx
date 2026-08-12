"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

const NAV = [
  { href: "/manufacturing/production", label: "Production Line", icon: "🏭" },
  { href: "/manufacturing/supply-chain", label: "Supply Chain", icon: "🚚" },
  { href: "/manufacturing/warehouse", label: "Warehouse", icon: "📦" },
  { href: "/manufacturing/procurement", label: "Procurement", icon: "🛒" },
  { href: "/manufacturing/quality", label: "Quality Control", icon: "✅" },
];

import { useModuleAccess } from "@/lib/useModuleAccess";
import AccessRestrictedOverlay from "@/components/AccessRestrictedOverlay";

export default function ManufacturingLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const { loading: subLoading, hasAccess, isPaused, moduleName } = useModuleAccess("manufacturing_module");

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role") || "Employee";
    const name = localStorage.getItem("name");
    if (!token) {
      router.push("/login");
      return;
    }
    const roleLower = role.toLowerCase();
    if (roleLower !== "admin" && roleLower !== "superadmin" && roleLower !== "employee") {
      const dashboardMap: Record<string, string> = {
        superadmin: "/admin/companies",
        admin: "/dashboard/admin",
        employee: "/dashboard/employee",
        finance: "/finance/dashboard",
        viewer: "/viewer/dashboard",
      };
      router.push(dashboardMap[roleLower] || "/dashboard/employee");
      return;
    }
    setUser({ name: name ?? "User", role: role });
    setLoading(false);
  }, [router]);

  if (loading || subLoading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0f1117", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      <aside style={{ width: 240, background: "linear-gradient(180deg, #1a1d2e 0%, #0f1117 100%)", borderRight: "1px solid rgba(99,102,241,0.2)", display: "flex", flexDirection: "column", padding: "0", flexShrink: 0 }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(99,102,241,0.15)" }}>
          <Link href="/manufacturing/production" style={{ textDecoration: "none" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#818cf8", letterSpacing: "-0.5px" }}>⚡ InteliCore</div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, letterSpacing: "1px", textTransform: "uppercase" }}>Manufacturing Module</div>
          </Link>
        </div>
        <nav style={{ flex: 1, padding: "16px 12px" }}>
          {NAV.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} style={{ textDecoration: "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, marginBottom: 4, fontSize: 14, fontWeight: active ? 600 : 400, color: active ? "#e2e8f0" : "#94a3b8", background: active ? "rgba(99,102,241,0.15)" : "transparent", borderLeft: active ? "3px solid #818cf8" : "3px solid transparent" }}>
                  <span>{item.icon}</span>{item.label}
                </div>
              </Link>
            );
          })}
        </nav>
        <div style={{ padding: "16px 12px", borderTop: "1px solid rgba(99,102,241,0.15)" }}>
             <Link href={`/dashboard/${user?.role?.toLowerCase()}`} style={{ display: 'block', textAlign: "center", padding: "8px", borderRadius: 6, background: "rgba(99,102,241,0.1)", color: "#818cf8", fontSize: 12, textDecoration: "none", fontWeight: 500, marginBottom: 8 }}>Back to Dashboard</Link>
             <LogoutButton />
        </div>
      </aside>
      <main style={{ flex: 1, overflow: "auto", padding: 40, position: "relative" }}>
        {!hasAccess ? (
          <AccessRestrictedOverlay moduleName={moduleName || "Manufacturing Module"} isPaused={isPaused} />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
