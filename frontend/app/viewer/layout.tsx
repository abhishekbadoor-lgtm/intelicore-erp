"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";

const NAV = [
  { href: "/viewer/dashboard", label: "Overview", icon: "👁️" },
  { href: "/viewer/hr", label: "HR Overview", icon: "👥" },
  { href: "/viewer/finance", label: "Finance Overview", icon: "💰" },
  { href: "/viewer/sales", label: "Sales Overview", icon: "🛒" },
  { href: "/viewer/inventory", label: "Inventory Overview", icon: "📦" },
  { href: "/viewer/reports", label: "All Reports", icon: "📊" },
];

export default function ViewerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role") || "Employee";
    const name = localStorage.getItem("name");
    if (!token) {
      router.push("/login");
      return;
    }
    const roleLower = role.toLowerCase();
    if (roleLower !== "viewer" && roleLower !== "admin" && roleLower !== "superadmin") {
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
  }, [router]);

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050505", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      {/* Sidebar */}
      <aside style={{
        width: 240,
        background: "linear-gradient(180deg, #09090b 0%, #050505 100%)",
        borderRight: "1px solid rgba(20,184,166,0.15)",
        display: "flex",
        flexDirection: "column",
        padding: "0",
        flexShrink: 0,
      }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(20,184,166,0.1)" }}>
          <Link href="/viewer/dashboard" style={{ textDecoration: "none" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#14b8a6", letterSpacing: "-0.5px" }}>
              ⚡ InteliCore
            </div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, letterSpacing: "1px", textTransform: "uppercase" }}>
              Viewer Console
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
                  background: active ? "rgba(20,184,166,0.1)" : "transparent",
                  borderLeft: active ? "3px solid #14b8a6" : "3px solid transparent",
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

        <div style={{ padding: "16px 12px", borderTop: "1px solid rgba(20,184,166,0.1)" }}>
          {user && (
            <div style={{ marginBottom: 10, padding: "8px 12px", background: "rgba(20,184,166,0.05)", borderRadius: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#99f6e4" }}>{user.name}</div>
              <div style={{ fontSize: 11, color: "#64748b" }}>{user.role}</div>
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <Link href={`/dashboard/${user?.role?.toLowerCase()}`} style={{
              flex: 1, textAlign: "center", padding: "8px", borderRadius: 6,
              background: "rgba(20,184,166,0.08)", color: "#14b8a6", fontSize: 12,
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

      <main style={{ flex: 1, overflow: "auto" }}>
        {children}
      </main>
    </div>
  );
}
