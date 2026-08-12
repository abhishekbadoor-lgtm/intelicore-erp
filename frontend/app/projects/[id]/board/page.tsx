"use client";

import { useEffect, use } from 'react';
import { useRouter } from 'next/navigation';

export default function BoardRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  useEffect(() => {
    router.replace(`/projects/${id}`);
  }, [id, router]);

  return (
    <div className="min-h-screen bg-[#020203] text-white flex items-center justify-center opacity-40">
      <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mb-4" />
      <span className="text-[10px] font-black uppercase tracking-widest ml-3">Syncing Workspace Node...</span>
    </div>
  );
}
