import type { FormEvent, ReactNode } from 'react'
import { X } from 'lucide-react'

interface QueueModalProps {
  title: string
  description: string
  submitLabel: string
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  children: ReactNode
}

export const queueFieldClass = 'mt-1.5 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'

export function QueueModal({ title, description, submitLabel, onClose, onSubmit, children }: QueueModalProps) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-5">
      <button type="button" aria-label="Close dialog overlay" onClick={onClose} className="absolute inset-0 bg-slate-950/35" />
      <section role="dialog" aria-modal="true" aria-labelledby="queue-dialog-title" className="relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 sm:max-w-[480px] sm:rounded-lg">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 id="queue-dialog-title" className="text-[15px] font-semibold text-slate-900">{title}</h2>
            <p className="mt-1 text-[11px] text-slate-500">{description}</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <form noValidate onSubmit={onSubmit} className="space-y-4 px-5 py-5 sm:px-6">
          {children}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="h-9 rounded-md border border-slate-200 px-4 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" className="inline-flex h-9 items-center justify-center rounded-md bg-brand-600 px-4 text-[11px] font-semibold text-white shadow-sm hover:bg-brand-700">{submitLabel}</button>
          </div>
        </form>
      </section>
    </div>
  )
}