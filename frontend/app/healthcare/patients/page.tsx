"use client";

export default function PatientsPage() {
  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>Patient Management</h1>
      <p style={{ color: "#64748b", marginBottom: 32 }}>Centralized patient records, medical history, and diagnostics.</p>
      
      <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 16, padding: 40, textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🏥</div>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: "#fff" }}>Coming Soon</h2>
        <p style={{ color: "#52525b", marginTop: 8 }}>The Patient Management module is being prepared for clinical use.</p>
      </div>
    </div>
  );
}
