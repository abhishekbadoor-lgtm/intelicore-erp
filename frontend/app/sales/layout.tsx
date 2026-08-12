"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import api from "@/lib/api";

import { useModuleAccess } from "@/lib/useModuleAccess";
import AccessRestrictedOverlay from "@/components/AccessRestrictedOverlay";

const NAV = [
  { href: "/sales", label: "Orders History", icon: "🧾" },
  { href: "/sales/new", label: "Create Order", icon: "➕" },
  { href: "/sales/customers", label: "Customers", icon: "👤" },
];

export default function SalesLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const { loading: subLoading, hasAccess, isPaused, moduleName } = useModuleAccess("sales_orders");

  useEffect(() => {
    const checkAccess = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const profileRes = await api.get('/auth/profile');
        const profile = profileRes.data;
        const role = profile.role || "Employee";
        const name = profile.name || "User";

        const roleLower = role.toLowerCase();
        const permissions = profile.role_obj?.permissions?.map((p: { name: string }) => p.name) || [];

        const hasAccess = 
          roleLower === "admin" || 
          roleLower === "superadmin" || 
          permissions.includes("inventory.manage_orders");

        if (!hasAccess) {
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

        setUser({ name, role });
      } catch (err) {
        console.error("Failed to verify access in sales layout", err);
        router.push("/login");
      } finally {
        setLoading(false);
      }
    };

    checkAccess();
  }, [router]);

  if (loading || subLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#0f1117', color: '#a1a1aa', fontFamily: 'Inter, sans-serif' }}>
        <div style={{ width: 32, height: 32, border: '4px solid #818cf8', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} className="animate-spin" />
        <span style={{ marginLeft: 12 }}>Authenticating session...</span>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0f1117", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      {/* Sidebar */}
      <aside style={{
        width: 240,
        background: "linear-gradient(180deg, #1a1d2e 0%, #0f1117 100%)",
        borderRight: "1px solid rgba(99,102,241,0.2)",
        display: "flex",
        flexDirection: "column",
        padding: "0",
        flexShrink: 0,
      }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(99,102,241,0.15)" }}>
          <Link href="/sales" style={{ textDecoration: "none" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#818cf8", letterSpacing: "-0.5px" }}>
              ⚡ InteliCore
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, letterSpacing: "1px", textTransform: "uppercase" }}>
              Sales & Orders
            </div>
          </Link>
        </div>

        <nav style={{ flex: 1, padding: "16px 12px" }}>
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} style={{ textDecoration: "none" }}>
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  borderRadius: 8,
                  marginBottom: 4,
                  fontSize: 14,
                  fontWeight: active ? 600 : 400,
                  color: active ? "#e2e8f0" : "#94a3b8",
                  background: active ? "rgba(99,102,241,0.15)" : "transparent",
                  borderLeft: active ? "3px solid #818cf8" : "3px solid transparent",
                  transition: "all 0.15s",
                  cursor: "pointer",
                }}>
                  <span>{item.icon}</span>
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div style={{ padding: "16px 12px", borderTop: "1px solid rgba(99,102,241,0.15)" }}>
          {user && (
            <div style={{ marginBottom: 10, padding: "8px 12px", background: "rgba(99,102,241,0.08)", borderRadius: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#c7d2fe" }}>{user.name}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>{user.role}</div>
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <Link href={`/dashboard/${user?.role?.toLowerCase()}`} style={{
              flex: 1, textAlign: "center", padding: "8px", borderRadius: 6,
              background: "rgba(99,102,241,0.1)", color: "#818cf8", fontSize: 12,
              textDecoration: "none", fontWeight: 500,
            }}>
              Dashboard
            </Link>
            <LogoutButton style={{
              flex: 1, padding: "8px", borderRadius: 6,
              background: "rgba(239,68,68,0.1)", color: "#f87171", fontSize: 12,
              border: "none", cursor: "pointer", fontWeight: 500,
            }}>
              Logout
            </LogoutButton>
          </div>
        </div>
      </aside>

      <main style={{ flex: 1, overflow: "auto", position: "relative" }}>
        {!hasAccess ? (
          <AccessRestrictedOverlay moduleName={moduleName || "Sales & Orders"} isPaused={isPaused} />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
