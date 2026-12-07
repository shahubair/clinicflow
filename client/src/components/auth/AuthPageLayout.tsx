import { Activity } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

interface AuthPageLayoutProps {
  title: string
  description: string
  children: ReactNode
}

export function AuthPageLayout({ title, description, children }: AuthPageLayoutProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f8fc] px-4 py-10">
      <section className="w-full max-w-[440px] rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <Link to="/login" className="mb-8 inline-flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Activity size={20} aria-hidden="true" />
          </span>
          <span className="text-[17px] font-semibold tracking-[-0.03em] text-slate-900">
            Clinic<span className="text-brand-600">Flow</span>
          </span>
        </Link>
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-slate-900">{title}</h1>
        <p className="mt-1.5 text-sm text-slate-500">{description}</p>
        <div className="mt-6">{children}</div>
      </section>
    </main>
  )
}
