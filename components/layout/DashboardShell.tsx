'use client'

import { useState } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import TopBar from '@/components/layout/TopBar'

interface Props {
  children: React.ReactNode
  employeeName: string
  companyName: string
}

export default function DashboardShell({ children, employeeName, companyName }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden">
      <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen(v => !v)} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar
          companyName={companyName}
          employeeName={employeeName}
          onMenuToggle={() => setSidebarOpen(v => !v)}
        />
        <main className="flex-1 overflow-auto p-6 bg-slate-950">
          {children}
        </main>
      </div>
    </div>
  )
}
