'use client'

import { useState } from 'react'
import type { ShiftTemplate } from '@/lib/types'

interface Props {
  initialTemplates: ShiftTemplate[]
  companyId: string
  holidays: { id: string; holiday_date: string; name_en: string; name_zh: string | null; is_paid: boolean }[]
}

const PRESET_COLORS = ['#3B82F6', '#22C55E', '#8B5CF6', '#F59E0B', '#EF4444', '#06B6D4']

export default function SettingsClient({ initialTemplates, companyId, holidays }: Props) {
  const [templates, setTemplates] = useState<ShiftTemplate[]>(initialTemplates)
  const [tab, setTab] = useState<'shifts' | 'holidays'>('shifts')
  const [form, setForm] = useState({ name: '', start_time: '08:00', end_time: '17:00', crosses_midnight: false, color: '#3B82F6', break_minutes: '30' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleAddTemplate(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const res = await fetch('/api/shift-templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, break_minutes: Number(form.break_minutes), company_id: companyId }),
    })
    const data = await res.json()
    if (res.ok) {
      setTemplates(prev => [...prev, data])
      setForm({ name: '', start_time: '08:00', end_time: '17:00', crosses_midnight: false, color: '#3B82F6', break_minutes: '30' })
    } else {
      setError(data.error)
    }
    setSaving(false)
  }

  return (
    <div>
      <div className="flex gap-1 mb-6 bg-slate-900 border border-slate-800 rounded-xl p-1 w-fit">
        {(['shifts', 'holidays'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${tab === t ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}>
            {t === 'shifts' ? 'Shift Templates' : 'Public Holidays'}
          </button>
        ))}
      </div>

      {tab === 'shifts' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Add template form */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h3 className="font-semibold text-white mb-4">Add Shift Template</h3>
            <form onSubmit={handleAddTemplate} className="space-y-4">
              {error && <p className="text-red-400 text-sm">{error}</p>}
              <div>
                <label className="block text-xs text-slate-400 mb-1">Name</label>
                <input required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm" placeholder="e.g. Morning" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Start</label>
                  <input type="time" required value={form.start_time} onChange={e => setForm(p => ({ ...p, start_time: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">End</label>
                  <input type="time" required value={form.end_time} onChange={e => setForm(p => ({ ...p, end_time: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Break (min)</label>
                  <input type="number" value={form.break_minutes} onChange={e => setForm(p => ({ ...p, break_minutes: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm" />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                    <input type="checkbox" checked={form.crosses_midnight} onChange={e => setForm(p => ({ ...p, crosses_midnight: e.target.checked }))}
                      className="rounded" />
                    Crosses midnight
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Color</label>
                <div className="flex gap-2 flex-wrap">
                  {PRESET_COLORS.map(c => (
                    <button key={c} type="button" onClick={() => setForm(p => ({ ...p, color: c }))}
                      className={`w-8 h-8 rounded-lg border-2 transition-all ${form.color === c ? 'border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
              <button type="submit" disabled={saving}
                className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white py-2 rounded-lg text-sm font-medium transition-colors">
                {saving ? 'Saving…' : 'Add Template'}
              </button>
            </form>
          </div>

          {/* Templates list */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
            <h3 className="font-semibold text-white mb-4">Existing Templates</h3>
            <div className="space-y-2">
              {templates.map(t => (
                <div key={t.id} className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50">
                  <div className="w-3 h-8 rounded-sm flex-shrink-0" style={{ backgroundColor: t.color }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-white text-sm font-medium">{t.name}</div>
                    <div className="text-xs text-slate-400">{t.start_time.slice(0,5)}–{t.end_time.slice(0,5)}{t.crosses_midnight ? '+' : ''} · {t.break_minutes}min break</div>
                  </div>
                </div>
              ))}
              {templates.length === 0 && <p className="text-slate-500 text-sm">No templates yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'holidays' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800">
                <th className="text-left px-4 py-3 text-xs text-slate-400 font-medium">Date</th>
                <th className="text-left px-4 py-3 text-xs text-slate-400 font-medium">Holiday (EN)</th>
                <th className="text-left px-4 py-3 text-xs text-slate-400 font-medium">Holiday (ZH)</th>
                <th className="text-left px-4 py-3 text-xs text-slate-400 font-medium">Paid</th>
              </tr>
            </thead>
            <tbody>
              {holidays.map((h) => (
                <tr key={h.id} className="border-b border-slate-800/50">
                  <td className="px-4 py-3 text-slate-300 font-mono">{h.holiday_date}</td>
                  <td className="px-4 py-3 text-white">{h.name_en}</td>
                  <td className="px-4 py-3 text-slate-400">{h.name_zh ?? '–'}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${h.is_paid ? 'bg-green-500/20 text-green-400' : 'bg-slate-700 text-slate-400'}`}>
                      {h.is_paid ? 'Paid' : 'Unpaid'}
                    </span>
                  </td>
                </tr>
              ))}
              {holidays.length === 0 && (
                <tr><td colSpan={4} className="text-center text-slate-500 py-8">Run the seed migration to add Malaysian public holidays.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
