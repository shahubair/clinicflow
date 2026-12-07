import { useCallback, useEffect, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Stethoscope,
  UsersRound,
  X,
} from 'lucide-react'
import { apiRequest } from '../api/client'
import { subscribeToQueueRefresh } from '../api/queueRealtime'
import { MetricCard } from '../components/dashboard/MetricCard'
import { QueueActivityFeed } from '../components/queue/QueueActivityFeed'
import { QueueDoctorSelector } from '../components/queue/QueueDoctorSelector'
import { QueueHistoryPanel } from '../components/queue/QueueHistoryPanel'
import { QueueTable } from '../components/queue/QueueTable'
import { PriorityModal } from '../components/queue/PriorityModal'
import { RegisterWalkInModal, type WalkInValues } from '../components/queue/RegisterWalkInModal'
import { TransferPatientModal, type TransferValues } from '../components/queue/TransferPatientModal'
import { useAuth } from '../context/AuthContext'
import { useDoctors } from '../context/DoctorsContext'
import { getDateKeyInTimezone } from '../utils/dateTime'
import type { DashboardMetric, QueueActivityEvent, QueueEntryRecord, QueuePriority } from '../types'
import type { QueueApiEntry, QueueApiEvent, QueueHistoryResponse, QueueListResponse } from '../types/queue'

type ActiveDialog = 'walk-in' | 'transfer' | 'priority' | null
type QueueStatusFilter = 'ALL' | QueueEntryRecord['status']

const statusOptions: { value: QueueStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'WAITING', label: 'Waiting' },
  { value: 'IN_PROGRESS', label: 'In consultation' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'TRANSFERRED', label: 'Transferred' },
]

function mapEntry(entry: QueueApiEntry): QueueEntryRecord {
  return {
    id: entry.id,
    doctorId: entry.doctorId,
    tokenNumber: entry.tokenNumber,
    patientName: entry.patient.fullName,
    phoneNumber: entry.patient.phoneNumber,
    appointmentType: entry.appointment ? 'Appointment' : 'Walk-in',
    priority: entry.priority,
    waitingMinutes: 0,
    waitingEstimateMinutes: entry.waitingEstimateMinutes,
    patientsAhead: entry.patientsAhead,
    status: entry.status,
    queueDate: entry.queueDate.slice(0, 10),
    source: entry.appointmentId ? 'APPOINTMENT' : 'WALK_IN',
    appointmentId: entry.appointmentId,
    replacementEntryId: entry.replacementEntryId ?? undefined,
    transferredFromId: entry.transferredFrom?.id,
    startedAt: entry.startedAt ?? undefined,
    completedAt: entry.completedAt ?? undefined,
    doctorName: entry.doctor.user.name,
  }
}

function eventDetail(event: QueueApiEvent): string {
  if (event.eventType === 'CREATED') {
    return `Queue entry created · Token ${String(event.queueEntry.tokenNumber).padStart(3, '0')}`
  }
  if (event.eventType === 'TRANSFERRED') {
    const replacement = event.replacementEntry
    return replacement
      ? `Token ${String(event.queueEntry.tokenNumber).padStart(3, '0')} → ${String(replacement.tokenNumber).padStart(3, '0')} · ${replacement.doctor.user.name}`
      : `Token ${String(event.queueEntry.tokenNumber).padStart(3, '0')} transferred`
  }
  if (event.eventType === 'PRIORITY_CHANGED') {
    return `Priority changed from ${event.fromPriority ?? '—'} to ${event.toPriority ?? '—'}`
  }
  return `Status changed from ${event.fromStatus ?? '—'} to ${event.toStatus ?? '—'}`
}

function mapEvent(event: QueueApiEvent): QueueActivityEvent {
  return {
    id: event.id,
    doctorIds: [
      event.queueEntry.doctor.id,
      ...(event.replacementEntry ? [event.replacementEntry.doctor.id] : []),
    ],
    patientName: event.queueEntry.patient.fullName,
    eventType: event.eventType,
    detail: eventDetail(event),
    time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(event.occurredAt)),
    occurredAt: event.occurredAt,
    tokenNumber: event.queueEntry.tokenNumber,
    doctorName: event.queueEntry.doctor.user.name,
    fromPriority: event.fromPriority ?? undefined,
    toPriority: event.toPriority ?? undefined,
    fromStatus: event.fromStatus ?? undefined,
    toStatus: event.toStatus ?? undefined,
    replacementTokenNumber: event.replacementEntry?.tokenNumber,
  }
}

export function QueueManagementPage() {
  const { user } = useAuth()
  const timeZone = user?.clinic.timezone ?? 'Asia/Kolkata'
  const today = getDateKeyInTimezone(new Date(), timeZone)
  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone,
  }).format(new Date())
  const isClinicStaff = user?.role === 'CLINIC_STAFF'
  const {
    doctors: allDoctors,
    isLoading: doctorsLoading,
    error: doctorsError,
    refreshDoctors,
  } = useDoctors()
  const doctors = allDoctors.filter((doctor) => doctor.isActive)

  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [statusFilter, setStatusFilter] = useState<QueueStatusFilter>('ALL')
  const [entries, setEntries] = useState<QueueEntryRecord[]>([])
  const [activity, setActivity] = useState<QueueActivityEvent[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null)
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null)
  const [pendingEntryId, setPendingEntryId] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const [historyId, setHistoryId] = useState<string | null>(null)
  const [history, setHistory] = useState<QueueHistoryResponse['entry'] | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [historyRetry, setHistoryRetry] = useState(0)

  const refresh = useCallback(() => setRefreshKey((current) => current + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    void apiRequest<QueueListResponse>('/queue', { signal: controller.signal })
      .then((result) => {
        setEntries(result.entries.map(mapEntry))
        setActivity(result.events.map(mapEvent))
        setError('')
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Unable to load today’s queue.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })
    return () => controller.abort()
  }, [refreshKey, today])

  useEffect(() => {
    return subscribeToQueueRefresh(refresh)
  }, [refresh])

  useEffect(() => {
    if (!historyId) return
    const controller = new AbortController()
    void apiRequest<QueueHistoryResponse>(`/queue/${encodeURIComponent(historyId)}/history`, { signal: controller.signal })
      .then(({ entry }) => setHistory(entry))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setHistoryError(cause instanceof Error ? cause.message : 'Unable to load queue history.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setHistoryLoading(false)
      })
    return () => controller.abort()
  }, [historyId, historyRetry])

  useEffect(() => {
    if (!toast) return
    const timeoutId = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timeoutId)
  }, [toast])

  const selectedDoctor = doctors.find((doctor) => doctor.id === selectedDoctorId) ?? doctors[0]
  const doctorQueue = entries.filter((entry) => entry.doctorId === selectedDoctor?.id)
  const visibleQueue = doctorQueue.filter((entry) => statusFilter === 'ALL' || entry.status === statusFilter)
  const waitingEntries = doctorQueue.filter((entry) => entry.status === 'WAITING')
  const inConsultationCount = doctorQueue.filter((entry) => entry.status === 'IN_PROGRESS').length
  const completedCount = doctorQueue.filter((entry) => entry.status === 'COMPLETED').length
  const averageWaitEstimate = waitingEntries.length
    ? Math.round(waitingEntries.reduce((total, entry) => total + (entry.waitingEstimateMinutes ?? 0), 0) / waitingEntries.length)
    : 0
  const waitingCounts = Object.fromEntries(doctors.map((doctor) => [
    doctor.id,
    entries.filter((entry) => entry.doctorId === doctor.id && entry.status === 'WAITING').length,
  ]))
  const activeEntry = entries.find((entry) => entry.id === activeEntryId) ?? null
  const sourceDoctor = activeEntry ? allDoctors.find((doctor) => doctor.id === activeEntry.doctorId) : undefined
  const visibleActivity = activity.filter((event) => event.doctorIds.includes(selectedDoctor?.id ?? ''))

  const metrics: DashboardMetric[] = [
    { id: 'waiting', label: 'Total waiting', value: String(waitingEntries.length).padStart(2, '0'), detail: selectedDoctor?.name ?? 'Selected doctor', change: 'Waiting', trend: 'steady' },
    { id: 'consulting', label: 'In consultation', value: String(inConsultationCount).padStart(2, '0'), detail: 'active now', change: 'In progress', trend: 'steady' },
    { id: 'completed', label: 'Completed today', value: String(completedCount).padStart(2, '0'), detail: selectedDoctor?.name ?? 'Selected doctor', change: 'Today', trend: 'up' },
    { id: 'average-wait', label: 'Approx. wait', value: `${averageWaitEstimate}m`, detail: 'waiting patients', change: 'Estimate', trend: 'steady' },
  ]
  const metricIcons = [UsersRound, Stethoscope, CheckCircle2, Clock3] as const
  const metricTones = ['blue', 'teal', 'green', 'amber'] as const

  async function changeStatus(entry: QueueEntryRecord, status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED') {
    if (pendingEntryId) return
    setPendingEntryId(entry.id)
    setError('')
    try {
      await apiRequest(`/queue/${encodeURIComponent(entry.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      const label = status === 'IN_PROGRESS' ? 'Consultation started' : status === 'COMPLETED' ? 'Consultation completed' : 'Queue entry cancelled'
      setToast(`${label} for ${entry.patientName}.`)
      refresh()
      if (historyId === entry.id) setHistoryRetry((current) => current + 1)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update queue status.')
    } finally {
      setPendingEntryId(null)
    }
  }

  async function registerWalkIn(values: WalkInValues) {
    const result = await apiRequest<{
      patient: { id: string; fullName: string }
      queueEntry: { tokenNumber: number }
      reusedPatient: boolean
    }>('/queue/walk-ins', {
      method: 'POST',
      body: JSON.stringify({
        fullName: values.patientName,
        phoneNumber: values.phoneNumber,
        doctorId: values.doctorId,
        preferredDoctorId: values.doctorId,
        priority: values.priority,
      }),
    })
    const doctor = doctors.find((item) => item.id === values.doctorId)
    setSelectedDoctorId(values.doctorId)
    setActiveDialog(null)
    setToast(`${result.patient.fullName} added to ${doctor?.name ?? 'the doctor'}’s queue · Token ${String(result.queueEntry.tokenNumber).padStart(3, '0')}.${result.reusedPatient ? ' Existing patient reused.' : ''}`)
    refresh()
  }

  async function transferPatient(values: TransferValues) {
    if (!activeEntry) return
    const destinationDoctor = doctors.find((doctor) => doctor.id === values.destinationDoctorId)
    const result = await apiRequest<{
      original: { patientName: string; tokenNumber: number }
      replacement: { tokenNumber: number }
    }>(`/queue/${encodeURIComponent(activeEntry.id)}/transfer`, {
      method: 'POST',
      body: JSON.stringify({ destinationDoctorId: values.destinationDoctorId }),
    })
    setActiveDialog(null)
    setActiveEntryId(null)
    setToast(`${result.original.patientName} transferred to ${destinationDoctor?.name ?? 'the selected doctor'} · Token ${String(result.replacement.tokenNumber).padStart(3, '0')}.`)
    refresh()
  }

  async function updatePriority(priority: QueuePriority) {
    if (!activeEntry) return
    await apiRequest(`/queue/${encodeURIComponent(activeEntry.id)}/priority`, {
      method: 'PATCH',
      body: JSON.stringify({ priority }),
    })
    setActiveDialog(null)
    setActiveEntryId(null)
    setToast(`Priority updated for ${activeEntry.patientName}.`)
    refresh()
  }

  function openHistory(entry: QueueEntryRecord) {
    setHistory(null)
    setHistoryError('')
    setHistoryLoading(true)
    setHistoryId(entry.id)
  }

  function closeHistory() {
    setHistory(null)
    setHistoryError('')
    setHistoryId(null)
  }

  if (doctorsLoading) {
    return <p className="rounded-lg border border-slate-200 bg-white px-5 py-8 text-center text-[12px] text-slate-500">Loading clinic doctors…</p>
  }
  if (doctorsError) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">
        <span>{doctorsError}</span>
        <button type="button" onClick={() => void refreshDoctors()} className="font-semibold underline underline-offset-2">Try again</button>
      </div>
    )
  }
  if (!selectedDoctor) {
    return (
      <section className="flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white px-6 text-center">
        <span className="text-[13px] font-semibold text-slate-800">{allDoctors.length === 0 ? 'No doctors yet' : 'No active doctors'}</span>
        <p className="mt-1 text-[11px] text-slate-500">Add or activate a doctor before managing queues.</p>
      </section>
    )
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.035em] text-slate-900 sm:text-[24px]">Queue Management</h2>
          <p className="mt-1 text-[12px] text-slate-500">Monitor patient flow and manage doctor-specific queues.</p>
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <span className="inline-flex h-9 items-center gap-2 text-[10px] font-medium text-slate-500">
            <CalendarDays size={14} className="text-slate-400" aria-hidden="true" />
            {todayLabel}
          </span>
          {isClinicStaff && <button type="button" onClick={() => setActiveDialog('walk-in')} className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-md bg-brand-600 px-3.5 text-[11px] font-semibold text-white shadow-sm shadow-blue-900/10 transition-colors hover:bg-brand-700 sm:self-auto"><UsersRound size={15} aria-hidden="true" />Register Walk-in</button>}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">
          <span>{error}</span>
          <button type="button" onClick={() => { setIsLoading(true); refresh() }} className="inline-flex items-center gap-1.5 font-semibold"><RefreshCw size={13} aria-hidden="true" />Retry</button>
        </div>
      )}

      <section aria-label="Queue summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric, index) => {
          const Icon = metricIcons[index]
          const tone = metricTones[index]
          return <MetricCard key={metric.id} metric={metric} icon={Icon} tone={tone} />
        })}
      </section>

      {isClinicStaff && (
        <section className="space-y-3" aria-label="Doctor queues">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold text-slate-800">Doctor queues</h2>
            <span className="text-[10px] text-slate-500">Select a doctor to view their queue</span>
          </div>
          <QueueDoctorSelector doctors={doctors} selectedDoctorId={selectedDoctor.id} waitingCounts={waitingCounts} onSelect={setSelectedDoctorId} />
        </section>
      )}

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-900">{selectedDoctor.name}&apos;s queue</h2>
            <p className="mt-0.5 text-[10px] text-slate-500">{selectedDoctor.consultationDurationMinutes} min average consultation · {todayLabel}</p>
          </div>
          <div className="flex items-center gap-2">
            <select aria-label="Filter queue by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as QueueStatusFilter)} className="h-8 rounded-md border border-slate-200 bg-white px-2 text-[10px] text-slate-700 outline-none focus:border-brand-500">
              {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-600">{doctorQueue.length} entries</span>
          </div>
        </div>
        {isLoading ? (
          <div role="status" className="flex min-h-48 items-center justify-center text-[12px] text-slate-500">Loading today&apos;s queue…</div>
        ) : error && doctorQueue.length === 0 ? (
          <div role="status" className="flex min-h-48 items-center justify-center px-6 text-center text-[12px] text-slate-500">Queue data is unavailable until the request succeeds.</div>
        ) : (
          <QueueTable
            entries={visibleQueue}
            canChangePriority={isClinicStaff}
            canTransfer={isClinicStaff}
            onStartConsultation={(entry) => void changeStatus(entry, 'IN_PROGRESS')}
            onCompleteConsultation={(entry) => void changeStatus(entry, 'COMPLETED')}
            onChangePriority={(entry) => { setActiveEntryId(entry.id); setActiveDialog('priority') }}
            onTransfer={(entry) => { setActiveEntryId(entry.id); setActiveDialog('transfer') }}
            onCancel={(entry) => void changeStatus(entry, 'CANCELLED')}
            onHistory={openHistory}
          />
        )}
        {!isLoading && <p className="border-t border-slate-100 px-4 py-2 text-[9px] text-slate-400 sm:px-5">Wait estimates are approximate and based on patients ahead, average consultation duration, and current consultation state.</p>}
      </section>

      <QueueActivityFeed events={visibleActivity} />

      {activeDialog === 'walk-in' && isClinicStaff && (
        <RegisterWalkInModal doctors={doctors} defaultDoctorId={selectedDoctor.id} onClose={() => setActiveDialog(null)} onRegister={registerWalkIn} />
      )}
      {activeDialog === 'transfer' && activeEntry && sourceDoctor && isClinicStaff && (
        <TransferPatientModal key={activeEntry.id} entry={activeEntry} sourceDoctor={sourceDoctor} doctors={doctors} onClose={() => { setActiveDialog(null); setActiveEntryId(null) }} onTransfer={transferPatient} />
      )}
      {activeDialog === 'priority' && activeEntry && isClinicStaff && (
        <PriorityModal key={activeEntry.id} entry={activeEntry} onClose={() => { setActiveDialog(null); setActiveEntryId(null) }} onSave={updatePriority} />
      )}
      {historyId && (
        <QueueHistoryPanel
          history={history}
          isLoading={historyLoading}
          error={historyError}
          onClose={closeHistory}
          onRetry={() => { setHistoryLoading(true); setHistoryError(''); setHistoryRetry((current) => current + 1) }}
        />
      )}

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-lg border border-emerald-200 bg-white px-3.5 py-3 text-[12px] font-medium text-slate-800 shadow-lg shadow-slate-900/10">
          <CheckCircle2 size={17} className="shrink-0 text-emerald-600" aria-hidden="true" />
          <span className="min-w-0 flex-1">{toast}</span>
          <button type="button" onClick={() => setToast('')} aria-label="Dismiss notification" className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={14} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  )
}
