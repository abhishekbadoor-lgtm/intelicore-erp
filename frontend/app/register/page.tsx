"use client";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../lib/api';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Employee');
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/register', { name, email, password, role });
      alert('Registration successful! Please login.');
      router.push('/login');
    } catch {
      alert('Registration failed.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form onSubmit={handleRegister} className="bg-white p-8 rounded shadow-md w-96">
        <h2 className="text-2xl mb-4 font-bold text-gray-800">Register</h2>
        <input 
          type="text" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} 
          className="w-full border p-2 mb-4 rounded text-black" required
        />
        <input 
          type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} 
          className="w-full border p-2 mb-4 rounded text-black" required
        />
        <input 
          type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} 
          className="w-full border p-2 mb-4 rounded text-black" required
        />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full border p-2 mb-4 rounded text-black">
          <option value="Employee">Employee</option>
          <option value="Manager">Manager</option>
          <option value="HR">HR</option>
          <option value="Admin">Admin</option>
        </select>
        <button type="submit" className="w-full bg-green-600 text-white p-2 rounded font-semibold hover:bg-green-700">
          Register
        </button>
        <p className="mt-4 text-sm text-gray-600">
          Already have an account? <a href="/login" className="text-blue-600 hover:underline">Login here</a>
        </p>
      </form>
    </div>
  );
}
