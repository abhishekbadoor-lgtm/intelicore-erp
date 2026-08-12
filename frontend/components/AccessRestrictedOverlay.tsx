"use client";

import Link from 'next/link';

interface AccessRestrictedOverlayProps {
  moduleName: string;
  isPaused?: boolean;
}

export default function AccessRestrictedOverlay({ moduleName, isPaused = false }: AccessRestrictedOverlayProps) {
  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(5, 5, 5, 0.95)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 9999,
      padding: '24px',
      borderRadius: '16px'
    }}>
      <div style={{
        maxWidth: '450px',
        width: '100%',
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '24px',
        padding: '40px',
        textAlign: 'center',
        boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
      }}>
        <div style={{
          fontSize: '48px',
          marginBottom: '24px',
        }}>
          {isPaused ? '⏸️' : '🔒'}
        </div>
        <h2 style={{
          fontSize: '24px',
          fontWeight: 800,
          color: '#fff',
          marginBottom: '16px'
        }}>
          {moduleName} {isPaused ? 'is Paused' : 'Access Restricted'}
        </h2>
        <p style={{
          color: '#a1a1aa',
          fontSize: '15px',
          lineHeight: '1.6',
          marginBottom: '32px'
        }}>
          {isPaused 
            ? 'This module has been temporarily disabled by your administrator. Contact your admin to re-enable it.' 
            : 'This module is not included in your current subscription. Subscribe to unlock full access.'}
        </p>
        {!isPaused ? (
          <Link 
            href="/dashboard/admin/settings"
            style={{
              display: 'inline-block',
              padding: '14px 28px',
              background: '#2563eb',
              color: '#fff',
              fontWeight: 700,
              fontSize: '14px',
              textDecoration: 'none',
              borderRadius: '12px',
              transition: 'all 0.2s',
              boxShadow: '0 4px 12px rgba(37,99,235,0.3)',
            }}
          >
            Subscribe to Unlock →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
