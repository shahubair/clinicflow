import type { LucideIcon } from 'lucide-react'

interface SectionPageProps {
  title: string
  icon: LucideIcon
}

export function SectionPage({ title, icon: Icon }: SectionPageProps) {
  return (
    <section className="flex min-h-[360px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-[16px] font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 text-[12px] text-slate-500">Nothing to display yet.</p>
    </section>
  )
}