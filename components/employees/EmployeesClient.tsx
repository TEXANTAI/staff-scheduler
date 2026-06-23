'use client'

import { useState } from 'react'
import type { Employee } from '@/lib/types'

interface Props {
  initial: Employee[]
  companyId: string
}

const EMPLOYMENT_LABELS: Record<string, string> = {
  full_time: 'Full-time', part_time: 'Part-time', contract: 'Contract',
}

export default function EmployeesClient({ initial, companyId }: Props) {
  const [employees, setEmployees] = useState<Employee[]>(initial)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ full_name: '', email: '', department: '', employment_type: 'full_time', hourly_rate: '', role: 'employee' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, hourly_rate: form.hourly_rate ? Number(form.hourly_rate) : undefined, company_id: companyId }),
    })
    const data = await res.json()
    if (res.ok) {
      setEmployees(prev => [...prev, data])
      setShowForm(false)
      setForm({ full_name: '', email: '', department: '', employment_type: 'full_time', hourly_rate: '', role: 'employee' })
    } else {
      setError(data.error ?? 'Failed to add employee')
    }
    setSaving(false)
  }

  async function handleDeactivate(id: string) {
    if (!confirm('Deactivate this employee?')) return
    const res = await fetch(`/api/employees/${id}`, { method: 'DELETE' })
    if (res.ok) setEmployees(prev => prev.filter(e => e.id !== id))
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setShowForm(v => !v)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          + Add Employee
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="bg-slate-900 border border-slate-700 rounded-xl p-6 mb-6 grid grid-cols-2 gap-4">
          {error && <p className="col-span-2 text-red-400 text-sm">{error}</p>}
          {[
            { label: 'Full Name', key: 'full_name', type: 'text', required: true },
            { label: 'Email', key: 'email', type: 'email', required: true },
            { label: 'Department', key: 'department', type: 'text', required: true },
            { label: 'Hourly Rate (MYR)', key: 'hourly_rate', type: 'number', required: false },
          ].map(f => (
            <div key={f.key}>
              <label className="block text-xs text-slate-400 mb-1">{f.label}</label>
              <input
                type={f.type}
                required={f.required}
                value={(form as Record<string, string>)[f.key]}
                onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm"
              />
            </div>
          ))}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Employment Type</label>
            <select
              value={form.employment_type}
              onChange={e => setForm(prev => ({ ...prev, employment_type: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm"
            >
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="contract">Contract</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Role</label>
            <select
              value={form.role}
              onChange={e => setForm(prev => ({ ...prev, role: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-800 border border-slate-700 text-white rounded-lg text-sm"
            >
              <option value="employee">Employee</option>
              <option value="manager">Manager</option>
            </select>
          </div>
          <div className="col-span-2 flex gap-3 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg">
              {saving ? 'Adding…' : 'Add & Send Invite'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800">
              {['Name', 'Department', 'Type', 'Role', 'Rate/hr', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs text-slate-400 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.map(emp => (
              <tr key={emp.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                <td className="px-4 py-3">
                  <div className="text-white font-medium">{emp.full_name}</div>
                  <div className="text-xs text-slate-500">{emp.email}</div>
                </td>
                <td className="px-4 py-3 text-slate-300">{emp.department}</td>
                <td className="px-4 py-3 text-slate-300">{EMPLOYMENT_LABELS[emp.employment_type]}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${emp.role === 'manager' ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-700 text-slate-300'}`}>
                    {emp.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-300 font-mono">
                  {emp.hourly_rate ? `RM ${Number(emp.hourly_rate).toFixed(2)}` : '–'}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => handleDeactivate(emp.id)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Deactivate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {employees.length === 0 && (
          <p className="text-center text-slate-500 py-12">No employees yet. Add your first team member above.</p>
        )}
      </div>
    </div>
  )
}
