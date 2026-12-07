import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthPageLayout } from '../components/auth/AuthPageLayout'
import { useAuth } from '../context/AuthContext'

export function RegistrationPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    clinicName: '',
    clinicAddress: '',
    clinicPhone: '',
    adminName: '',
    adminEmail: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await register(form)
      navigate('/', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to register. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthPageLayout title="Register your clinic" description="Create your clinic workspace and administrator account.">
      <form className="space-y-3.5" onSubmit={handleSubmit}>
        <label className="block text-sm font-medium text-slate-700">
          Clinic name
          <input required maxLength={120} value={form.clinicName} onChange={(event) => updateField('clinicName', event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Clinic address
          <input required maxLength={300} autoComplete="street-address" value={form.clinicAddress} onChange={(event) => updateField('clinicAddress', event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Clinic phone
          <input required maxLength={32} type="tel" autoComplete="tel" value={form.clinicPhone} onChange={(event) => updateField('clinicPhone', event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            Admin name
            <input required maxLength={120} autoComplete="name" value={form.adminName} onChange={(event) => updateField('adminName', event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Admin email
            <input required type="email" autoComplete="email" value={form.adminEmail} onChange={(event) => updateField('adminEmail', event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          </label>
        </div>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <input required minLength={8} maxLength={72} type="password" autoComplete="new-password" value={form.password} onChange={(event) => updateField('password', event.target.value)} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
          <span className="mt-1 block text-xs font-normal text-slate-500">Use at least 8 characters.</span>
        </label>
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
        >
          {isSubmitting ? 'Creating clinic…' : 'Create clinic account'}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-600">Sign in</Link>
      </p>
    </AuthPageLayout>
  )
}
