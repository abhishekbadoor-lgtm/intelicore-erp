"use client";

import { useModuleAccess } from "@/lib/useModuleAccess";
import AccessRestrictedOverlay from "@/components/AccessRestrictedOverlay";
import Link from "next/link";
import LogoutButton from "@/components/LogoutButton";
import { usePathname } from "next/navigation";

export default function CommunicationLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { loading, hasAccess, isPaused, moduleName } = useModuleAccess("communication");

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', background: '#0f1117', color: '#a1a1aa', fontFamily: 'Inter, sans-serif' }}>
        <div style={{ width: 32, height: 32, border: '4px solid #818cf8', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} className="animate-spin" />
        <span style={{ marginLeft: 12 }}>Loading communication system...</span>
      </div>
    );
  }

  const navItems = [
    { href: "/communication/chat", label: "Team Chat", icon: "💬" },
    { href: "/communication/announcements", label: "Announcements", icon: "📢" },
    { href: "/communication/inbox", label: "Inbox", icon: "📥" },
  ];

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0f1117", color: "#e2e8f0", fontFamily: "Inter, sans-serif" }}>
      <aside style={{ width: 240, background: "linear-gradient(180deg, #1a1d2e 0%, #0f1117 100%)", borderRight: "1px solid rgba(99,102,241,0.2)", display: "flex", flexDirection: "column", padding: "0", flexShrink: 0 }}>
        <div style={{ padding: "24px 20px 20px", borderBottom: "1px solid rgba(99,102,241,0.15)" }}>
          <Link href="/communication/chat" style={{ textDecoration: "none" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#818cf8", letterSpacing: "-0.5px" }}>⚡ InteliCore</div>
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2, letterSpacing: "1px", textTransform: "uppercase" }}>Communication</div>
          </Link>
        </div>
        <nav style={{ flex: 1, padding: "16px 12px" }}>
          {navItems.map((item) => {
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
             <Link href="/dashboard/admin" style={{ display: 'block', textAlign: "center", padding: "8px", borderRadius: 6, background: "rgba(99,102,241,0.1)", color: "#818cf8", fontSize: 12, textDecoration: "none", fontWeight: 500, marginBottom: 8 }}>Back to Dashboard</Link>
             <LogoutButton />
        </div>
      </aside>
      <main style={{ flex: 1, overflow: "auto", position: "relative" }}>
        {!hasAccess ? (
          <AccessRestrictedOverlay moduleName={moduleName || "Communication"} isPaused={isPaused} />
        ) : (
          children
        )}
      </main>
    </div>
  );
}
