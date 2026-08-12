"use client";

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import api from '@/lib/api';
import Link from 'next/link';
import { User, Phone, MapPin, Lock, X, CheckCircle, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function EmployeeProfilePage() {
  const [employee, setEmployee] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Modals visibility
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPwdModal, setShowPwdModal] = useState(false);

  // Form states
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', address: '', profile_picture: '' });
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

  // Status states
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [processing, setProcessing] = useState(false);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/employee/me');
      setEmployee(res.data);
      setProfileForm({
        name: res.data.name || '',
        phone: res.data.phone || '',
        address: res.data.address || '',
        profile_picture: res.data.profile_picture || ''
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        alert("Image file size must be less than 2MB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileForm(prev => ({
          ...prev,
          profile_picture: reader.result as string
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setProcessing(true);

    try {
      const res = await api.put('/employee/me', {
        name: profileForm.name,
        phone: profileForm.phone || null,
        address: profileForm.address || null,
        profile_picture: profileForm.profile_picture || null
      });
      setEmployee(res.data);
      setSuccess('Profile updated successfully!');
      setTimeout(() => {
        setShowEditModal(false);
        setSuccess('');
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setProcessing(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setError('New passwords do not match!');
      return;
    }

    setProcessing(true);
    try {
      await api.post('/employee/change-password', {
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password
      });
      setSuccess('Password updated successfully!');
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
      setTimeout(() => {
        setShowPwdModal(false);
        setSuccess('');
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.detail || 'Incorrect current password.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#050505', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: '#a1a1aa', fontSize: 16, fontWeight: 600 }}>Syncing profile...</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#050505', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      <Navbar name="Employee" />
      <div style={{ padding: '48px 64px', maxWidth: 900, margin: '0 auto' }}>
        <Link href="/dashboard/employee" style={{ color: '#52525b', textDecoration: 'none', fontSize: 14, display: 'flex', alignItems: 'center', gap: 6, transition: 'color 0.2s' }} onMouseEnter={e => e.currentTarget.style.color = '#fff'} onMouseLeave={e => e.currentTarget.style.color = '#52525b'}>
          ← Dashboard
        </Link>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 40 }}>
          <h1 style={{ fontSize: 36, fontWeight: 900, color: '#fff', letterSpacing: '-1px', margin: 0 }}>My Profile</h1>
          <div style={{ display: 'flex', gap: 12 }}>
            <button 
              onClick={() => {
                setProfileForm({
                  name: employee?.name || '',
                  phone: employee?.phone || '',
                  address: employee?.address || '',
                  profile_picture: employee?.profile_picture || ''
                });
                setError('');
                setSuccess('');
                setShowEditModal(true);
              }}
              style={{ padding: '12px 24px', background: 'rgba(255,255,255,0.03)', color: '#fff', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; }}
            >
              Modify Details
            </button>
            <button 
              onClick={() => {
                setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
                setError('');
                setSuccess('');
                setShowPwdModal(true);
              }}
              style={{ padding: '12px 24px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 16, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)' }}
              onMouseEnter={e => e.currentTarget.style.background = '#1d4ed8'}
              onMouseLeave={e => e.currentTarget.style.background = '#2563eb'}
            >
              Change Password
            </button>
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 32, padding: 48, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', backdropFilter: 'blur(20px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginBottom: 48 }}>
            {employee?.profile_picture ? (
              <img 
                src={employee.profile_picture} 
                alt="Profile" 
                style={{ width: 96, height: 96, borderRadius: 28, objectFit: 'cover', boxShadow: '0 10px 25px -5px rgba(37, 99, 235, 0.4)' }} 
              />
            ) : (
              <div style={{ width: 96, height: 96, background: 'linear-gradient(135deg, #2563eb, #6366f1)', borderRadius: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 38, fontWeight: 900, color: '#fff', boxShadow: '0 10px 25px -5px rgba(37, 99, 235, 0.4)' }}>
                {employee?.name?.charAt(0)}
              </div>
            )}
            <div>
              <h2 style={{ fontSize: 28, fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-0.5px' }}>{employee?.name}</h2>
              <div style={{ color: '#52525b', marginTop: 6, fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>{employee?.designation || 'Staff Member'}</span>
                <span style={{ color: 'rgba(255,255,255,0.1)' }}>•</span>
                <span style={{ color: '#2563eb', fontFamily: 'monospace', letterSpacing: '0.5px' }}>{employee?.employee_code}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 40 }}>
            <div>
              <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Email Address</label>
              <div style={{ fontSize: 16, color: '#fff', marginTop: 10, fontWeight: 600 }}>{employee?.user?.email}</div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Phone Number</label>
              <div style={{ fontSize: 16, color: '#fff', marginTop: 10, fontWeight: 600 }}>{employee?.phone || 'Not provided'}</div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Department</label>
              <div style={{ fontSize: 16, color: '#fff', marginTop: 10, fontWeight: 600 }}>{employee?.department?.name || 'General'}</div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Joining Date</label>
              <div style={{ fontSize: 16, color: '#fff', marginTop: 10, fontWeight: 600 }}>{employee?.date_of_joining || 'N/A'}</div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>System Role</label>
              <div style={{ fontSize: 16, color: '#fff', marginTop: 10, fontWeight: 600 }}>{employee?.user?.role || 'Employee'}</div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Employee Status</label>
              <div style={{ fontSize: 16, color: employee?.is_active ? '#10b981' : '#ef4444', marginTop: 10, fontWeight: 600 }}>
                {employee?.is_active ? 'Active' : 'Inactive'}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 40 }}>
            {/* Personal Address Card */}
            <div style={{ padding: 32, background: 'rgba(255,255,255,0.01)', borderRadius: 24, border: '1px solid rgba(255,255,255,0.02)' }}>
              <h3 style={{ fontSize: 13, fontWeight: 800, color: '#fff', marginBottom: 16, textTransform: 'uppercase', letterSpacing: '1px' }}>Personal Address</h3>
              <div style={{ color: '#71717a', lineHeight: 1.7, fontSize: 14, fontWeight: 500 }}>{employee?.address || 'No address on file.'}</div>
            </div>
            
            {/* Company Details Card */}
            <div style={{ padding: 32, background: 'rgba(99,102,241,0.02)', borderRadius: 24, border: '1px solid rgba(99,102,241,0.08)' }}>
              <h3 style={{ fontSize: 13, fontWeight: 800, color: '#818cf8', marginBottom: 16, textTransform: 'uppercase', letterSpacing: '1px' }}>Company Details</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>{employee?.company?.name || 'Intelicore ERP'}</div>
                  {(employee?.company?.industry || employee?.company?.company_size) && (
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {employee?.company?.industry && <span>{employee.company.industry}</span>}
                      {employee?.company?.industry && employee?.company?.company_size && <span> • </span>}
                      {employee?.company?.company_size && <span>{employee.company.company_size} employees</span>}
                    </div>
                  )}
                </div>
                <div style={{ fontSize: 13, color: '#94a3b8', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {employee?.company?.email && (
                    <div>📧 {employee.company.email}</div>
                  )}
                  {employee?.company?.phone && (
                    <div>📞 {employee.company.phone}</div>
                  )}
                  {employee?.company?.address && (
                    <div style={{ marginTop: 4, fontStyle: 'italic', fontSize: 12, color: '#64748b' }}>📍 {employee.company.address}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <AnimatePresence>
        {showEditModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowEditModal(false)}
              style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              style={{ position: 'relative', background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 32, padding: 40, maxWidth: 540, width: '100%', boxSizing: 'border-box', boxShadow: '0 30px 60px rgba(0,0,0,0.8)', zIndex: 101 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
                <h2 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-0.5px', margin: 0 }}>Modify Details</h2>
                <button onClick={() => setShowEditModal(false)} style={{ background: 'rgba(255,255,255,0.03)', border: 'none', borderRadius: 12, padding: 8, cursor: 'pointer', display: 'flex', color: '#71717a', transition: 'color 0.2s' }} onMouseEnter={e => e.currentTarget.style.color = '#fff'} onMouseLeave={e => e.currentTarget.style.color = '#71717a'}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 16, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', borderRadius: 16, marginBottom: 24, fontSize: 13, fontWeight: 600 }}>
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 16, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', color: '#4ade80', borderRadius: 16, marginBottom: 24, fontSize: 13, fontWeight: 600 }}>
                  <CheckCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <form onSubmit={handleUpdateProfile} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Profile Picture</label>
                  <div style={{ position: 'relative', width: 96, height: 96 }}>
                    {profileForm.profile_picture ? (
                      <img 
                        src={profileForm.profile_picture} 
                        alt="Preview" 
                        style={{ width: 96, height: 96, borderRadius: 28, objectFit: 'cover', border: '2px solid rgba(99,102,241,0.5)' }} 
                      />
                    ) : (
                      <div style={{ width: 96, height: 96, background: 'linear-gradient(135deg, #2563eb, #6366f1)', borderRadius: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 38, fontWeight: 900, color: '#fff' }}>
                        {profileForm.name?.charAt(0) || 'U'}
                      </div>
                    )}
                    <label 
                      htmlFor="avatar-upload" 
                      style={{ 
                        position: 'absolute', bottom: -4, right: -4, background: '#2563eb', color: '#fff', 
                        width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', 
                        justifyContent: 'center', cursor: 'pointer', fontSize: 14, boxShadow: '0 2px 8px rgba(0,0,0,0.5)' 
                      }}
                      title="Upload new image"
                    >
                      📷
                    </label>
                    <input 
                      id="avatar-upload" 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageChange} 
                      style={{ display: 'none' }} 
                    />
                  </div>
                  {profileForm.profile_picture && (
                    <button 
                      type="button" 
                      onClick={() => setProfileForm(prev => ({ ...prev, profile_picture: '' }))}
                      style={{ background: 'transparent', border: 'none', color: '#f87171', fontSize: 11, fontWeight: 700, cursor: 'pointer', marginTop: 4 }}
                    >
                      Remove Picture
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Full Name</label>
                  <div style={{ position: 'relative' }}>
                    <User className="w-5 h-5 text-zinc-600" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input 
                      required 
                      type="text" 
                      value={profileForm.name} 
                      onChange={e => setProfileForm({ ...profileForm, name: e.target.value })}
                      style={{ width: '100%', height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, paddingLeft: 48, paddingRight: 16, color: '#fff', fontSize: 14, fontWeight: 600, boxSizing: 'border-box' }} 
                      placeholder="Arun B" 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Phone Number</label>
                  <div style={{ position: 'relative' }}>
                    <Phone className="w-5 h-5 text-zinc-600" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input 
                      type="text" 
                      value={profileForm.phone} 
                      onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
                      style={{ width: '100%', height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, paddingLeft: 48, paddingRight: 16, color: '#fff', fontSize: 14, fontWeight: 600, boxSizing: 'border-box' }} 
                      placeholder="7852641265" 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Personal Address</label>
                  <div style={{ position: 'relative' }}>
                    <MapPin className="w-5 h-5 text-zinc-600" style={{ position: 'absolute', left: 16, top: 20, pointerEvents: 'none' }} />
                    <textarea 
                      value={profileForm.address} 
                      onChange={e => setProfileForm({ ...profileForm, address: e.target.value })}
                      style={{ width: '100%', minHeight: 120, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, paddingLeft: 48, paddingRight: 16, paddingTop: 18, paddingBottom: 16, color: '#fff', fontSize: 14, fontWeight: 600, resize: 'none', boxSizing: 'border-box', fontFamily: 'inherit' }} 
                      placeholder="Enter address..." 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
                  <button 
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    style={{ flex: 1, height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, color: '#71717a', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#fff'}
                    onMouseLeave={e => e.currentTarget.style.color = '#71717a'}
                  >
                    Abort
                  </button>
                  <button 
                    type="submit"
                    disabled={processing}
                    style={{ flex: 1, height: 56, background: '#fff', border: 'none', borderRadius: 16, color: '#000', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#e4e4e7'}
                    onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                  >
                    {processing ? 'Processing...' : 'Commit Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Change Password Modal */}
      <AnimatePresence>
        {showPwdModal && (
          <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPwdModal(false)}
              style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)' }}
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              style={{ position: 'relative', background: '#09090b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 32, padding: 40, maxWidth: 540, width: '100%', boxSizing: 'border-box', boxShadow: '0 30px 60px rgba(0,0,0,0.8)', zIndex: 101 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
                <h2 style={{ fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: '-0.5px', margin: 0 }}>Change Password</h2>
                <button onClick={() => setShowPwdModal(false)} style={{ background: 'rgba(255,255,255,0.03)', border: 'none', borderRadius: 12, padding: 8, cursor: 'pointer', display: 'flex', color: '#71717a', transition: 'color 0.2s' }} onMouseEnter={e => e.currentTarget.style.color = '#fff'} onMouseLeave={e => e.currentTarget.style.color = '#71717a'}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 16, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', borderRadius: 16, marginBottom: 24, fontSize: 13, fontWeight: 600 }}>
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 16, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', color: '#4ade80', borderRadius: 16, marginBottom: 24, fontSize: 13, fontWeight: 600 }}>
                  <CheckCircle className="w-5 h-5 flex-shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Current Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock className="w-5 h-5 text-zinc-600" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input 
                      required 
                      type="password" 
                      value={pwdForm.current_password} 
                      onChange={e => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                      style={{ width: '100%', height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, paddingLeft: 48, paddingRight: 16, color: '#fff', fontSize: 14, fontWeight: 600, boxSizing: 'border-box' }} 
                      placeholder="••••••••" 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>New Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock className="w-5 h-5 text-zinc-600" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input 
                      required 
                      type="password" 
                      value={pwdForm.new_password} 
                      onChange={e => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                      style={{ width: '100%', height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, paddingLeft: 48, paddingRight: 16, color: '#fff', fontSize: 14, fontWeight: 600, boxSizing: 'border-box' }} 
                      placeholder="••••••••" 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 11, color: '#52525b', textTransform: 'uppercase', letterSpacing: '1.5px', fontWeight: 800 }}>Confirm New Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock className="w-5 h-5 text-zinc-600" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                    <input 
                      required 
                      type="password" 
                      value={pwdForm.confirm_password} 
                      onChange={e => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
                      style={{ width: '100%', height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 16, paddingLeft: 48, paddingRight: 16, color: '#fff', fontSize: 14, fontWeight: 600, boxSizing: 'border-box' }} 
                      placeholder="••••••••" 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 16, marginTop: 12 }}>
                  <button 
                    type="button"
                    onClick={() => setShowPwdModal(false)}
                    style={{ flex: 1, height: 56, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: 16, color: '#71717a', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#fff'}
                    onMouseLeave={e => e.currentTarget.style.color = '#71717a'}
                  >
                    Abort
                  </button>
                  <button 
                    type="submit"
                    disabled={processing}
                    style={{ flex: 1, height: 56, background: '#fff', border: 'none', borderRadius: 16, color: '#000', fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', cursor: 'pointer', transition: 'all 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#e4e4e7'}
                    onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                  >
                    {processing ? 'Processing...' : 'Commit Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
