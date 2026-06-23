'use client'

import { supabase } from '@/lib/supabase'
import { useRouter } from 'next/navigation'

interface Props {
  companyName: string
  employeeName: string
  onMenuToggle: () => void
}

export default function TopBar({ companyName, employeeName, onMenuToggle }: Props) {
  const router = useRouter()

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="h-14 flex-shrink-0 bg-[#0F172A] border-b border-slate-800 flex items-center px-4 gap-4">
      <button
        onClick={onMenuToggle}
        className="text-slate-400 hover:text-white transition-colors p-1 rounded"
        aria-label="Toggle sidebar"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <span className="text-white font-semibold text-sm">{companyName}</span>

      <div className="ml-auto flex items-center gap-3">
        <span className="text-slate-400 text-sm hidden sm:block">{employeeName}</span>
        <button
          onClick={handleSignOut}
          className="text-slate-400 hover:text-white text-sm transition-colors"
        >
          Sign out
        </button>
      </div>
    </header>
  )
}
