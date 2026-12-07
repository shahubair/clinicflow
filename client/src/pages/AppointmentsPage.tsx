import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react'
import { apiRequest } from '../api/client'
import { AppointmentDetailsPanel } from '../components/appointments/AppointmentDetailsPanel'
import { AppointmentFilters } from '../components/appointments/AppointmentFilters'
import { AppointmentTable } from '../components/appointments/AppointmentTable'
import { NewAppointmentModal } from '../components/appointments/NewAppointmentModal'
import { useAuth } from '../context/AuthContext'
import { useDoctors } from '../context/DoctorsContext'
import { getDateKeyInTimezone } from '../utils/dateTime'
import type {
  AppointmentCreateValues,
  AppointmentDetailsResponse,
  AppointmentListResponse,
  AppointmentRecord,
  AppointmentStatus,
} from '../types/appointments'

const PAGE_SIZE = 20
type StatusFilter = 'ALL' | AppointmentStatus

export function AppointmentsPage() {
  const { user } = useAuth()
  const timeZone = user?.clinic.timezone ?? 'Asia/Kolkata'
  const { doctors: clinicDoctors, isLoading: doctorsLoading, error: doctorsError } = useDoctors()
  const canManageAppointments = user?.role === 'CLINIC_STAFF'
  const activeDoctors = clinicDoctors.filter((doctor) => doctor.isActive)
  const today = getDateKeyInTimezone(new Date(), timeZone)
  const tomorrowDate = new Date(`${today}T00:00:00Z`)
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1)
  const tomorrow = tomorrowDate.toISOString().slice(0, 10)

  const [selectedDate, setSelectedDate] = useState(today)
  const [search, setSearch] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState('ALL')
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('ALL')
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null)
  const [appointmentDetails, setAppointmentDetails] = useState<AppointmentRecord | null>(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [detailsRefresh, setDetailsRefresh] = useState(0)
  const [checkingInId, setCheckingInId] = useState<string | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [toast, setToast] = useState('')
  const requestId = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const request = ++requestId.current
    const timeoutId = window.setTimeout(() => {
      setIsLoading(true)
      setError('')
      const params = new URLSearchParams({
        date: selectedDate,
        page: String(page),
        pageSize: String(PAGE_SIZE),
      })
      if (search.trim()) params.set('search', search.trim())
      if (canManageAppointments && selectedDoctor !== 'ALL') params.set('doctorId', selectedDoctor)
      if (selectedStatus !== 'ALL') params.set('status', selectedStatus)

      void apiRequest<AppointmentListResponse>(`/appointments?${params.toString()}`, { signal: controller.signal })
        .then((result) => {
          if (request !== requestId.current) return
          setAppointments(result.appointments)
          setTotal(result.pagination.total)
          setTotalPages(result.pagination.totalPages)
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted || request !== requestId.current) return
          setError(cause instanceof Error ? cause.message : 'Unable to load appointments.')
        })
        .finally(() => {
          if (request === requestId.current) setIsLoading(false)
        })
    }, search ? 250 : 0)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [selectedDate, search, selectedDoctor, selectedStatus, page, refreshKey, canManageAppointments])

  useEffect(() => {
    if (!selectedAppointmentId) return
    const controller = new AbortController()
    void apiRequest<AppointmentDetailsResponse>(`/appointments/${encodeURIComponent(selectedAppointmentId)}`, { signal: controller.signal })
      .then(({ appointment }) => setAppointmentDetails(appointment))
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setDetailsError(cause instanceof Error ? cause.message : 'Unable to load appointment details.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailsLoading(false)
      })
    return () => controller.abort()
  }, [selectedAppointmentId, detailsRefresh])

  useEffect(() => {
    if (!toast) return
    const timeoutId = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timeoutId)
  }, [toast])

  const reload = useCallback(() => setRefreshKey((current) => current + 1), [])

  async function saveAppointment(values: AppointmentCreateValues) {
    const { appointment } = await apiRequest<{ appointment: AppointmentRecord }>('/appointments', {
      method: 'POST',
      body: JSON.stringify({
        patientId: values.patientId,
        doctorId: values.doctorId,
        scheduledAt: values.scheduledAt,
      }),
    })
    setSelectedDate(values.date)
    setSearch('')
    setSelectedDoctor('ALL')
    setSelectedStatus('ALL')
    setPage(1)
    setModalOpen(false)
    setToast(`Appointment scheduled for ${appointment.patient.fullName}.`)
    reload()
  }

  async function checkInAppointment(appointmentId: string) {
    if (checkingInId) return
    setCheckingInId(appointmentId)
    setError('')
    try {
      const { queueEntry } = await apiRequest<{
        appointment: { id: string; status: AppointmentStatus }
        queueEntry: { tokenNumber: number }
      }>(`/appointments/${encodeURIComponent(appointmentId)}/check-in`, { method: 'POST' })
      const appointment = appointments.find((item) => item.id === appointmentId)
      setToast(`${appointment?.patient.fullName ?? 'Patient'} checked in · Token ${String(queueEntry.tokenNumber).padStart(3, '0')}.`)
      reload()
      if (selectedAppointmentId === appointmentId) {
        setDetailsLoading(true)
        setDetailsRefresh((current) => current + 1)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to check in this appointment.')
    } finally {
      setCheckingInId(null)
    }
  }

  async function updateAppointmentStatus(status: AppointmentStatus) {
    if (!selectedAppointmentId) return
    setIsUpdating(true)
    setError('')
    try {
      const { appointment } = await apiRequest<{ appointment: AppointmentRecord }>(
        `/appointments/${encodeURIComponent(selectedAppointmentId)}`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
      )
      setToast(`${appointment.patient.fullName}'s appointment updated.`)
      reload()
      setDetailsLoading(true)
      setDetailsRefresh((current) => current + 1)
    } catch (cause) {
      setDetailsError(cause instanceof Error ? cause.message : 'Unable to update the appointment.')
    } finally {
      setIsUpdating(false)
    }
  }

  function openDetails(appointmentId: string) {
    setAppointmentDetails(null)
    setDetailsError('')
    setDetailsLoading(true)
    setSelectedAppointmentId(appointmentId)
  }

  function closeDetails() {
    setSelectedAppointmentId(null)
    setAppointmentDetails(null)
    setDetailsError('')
  }

  function retryDetails() {
    setDetailsLoading(true)
    setDetailsError('')
    setDetailsRefresh((current) => current + 1)
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.035em] text-slate-900 sm:text-[24px]">Appointments</h2>
          <p className="mt-1 text-[12px] text-slate-500">Manage clinic appointments and explicit patient check-ins.</p>
        </div>
        {canManageAppointments && (
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex h-9 items-center justify-center gap-2 self-start rounded-md bg-brand-600 px-3.5 text-[11px] font-semibold text-white shadow-sm shadow-blue-900/10 transition-colors hover:bg-brand-700 sm:self-auto">
            <Plus size={15} aria-hidden="true" />
            New Appointment
          </button>
        )}
      </div>

      <AppointmentFilters
        date={selectedDate}
        today={today}
        tomorrow={tomorrow}
        search={search}
        doctor={selectedDoctor}
        status={selectedStatus}
        doctors={canManageAppointments ? clinicDoctors.map((doctor) => ({ id: doctor.id, name: doctor.name })) : []}
        onDateChange={(date) => { setSelectedDate(date); setPage(1) }}
        onSearchChange={(value) => { setSearch(value); setPage(1) }}
        onDoctorChange={(doctor) => { setSelectedDoctor(doctor); setPage(1) }}
        onStatusChange={(status) => { setSelectedStatus(status); setPage(1) }}
      />
      {canManageAppointments && doctorsError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">{doctorsError}</p>}
      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800">{error}</p>}

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <p className="text-[12px] font-semibold text-slate-800">Appointment list</p>
          <p className="text-[10px] text-slate-500"><span className="font-semibold text-slate-700">{total}</span> {total === 1 ? 'appointment' : 'appointments'}</p>
        </div>
        {isLoading ? (
          <div role="status" className="flex min-h-52 items-center justify-center text-[12px] text-slate-500">Loading appointments…</div>
        ) : error ? (
          <div role="status" className="flex min-h-52 items-center justify-center px-6 text-center text-[12px] text-slate-500">Appointment list is unavailable until the request succeeds.</div>
        ) : (
          <AppointmentTable
            appointments={appointments}
            canManage={canManageAppointments}
            checkingInId={checkingInId}
            timeZone={timeZone}
            onCheckIn={(id) => void checkInAppointment(id)}
            onSelect={openDetails}
          />
        )}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 sm:px-5">
            <p className="text-[10px] text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 disabled:opacity-40"><ChevronLeft size={13} aria-hidden="true" />Previous</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 disabled:opacity-40">Next<ChevronRight size={13} aria-hidden="true" /></button>
            </div>
          </div>
        )}
      </section>

      {modalOpen && canManageAppointments && (
        <NewAppointmentModal
          doctors={activeDoctors}
          doctorsLoading={doctorsLoading}
          doctorsError={doctorsError}
          defaultDate={selectedDate}
          timeZone={timeZone}
          onClose={() => setModalOpen(false)}
          onSave={saveAppointment}
        />
      )}

      {selectedAppointmentId && (
        <AppointmentDetailsPanel
          appointment={appointmentDetails}
          isLoading={detailsLoading}
          error={detailsError}
          canManage={canManageAppointments}
          isUpdating={isUpdating}
          checkingInId={checkingInId}
          timeZone={timeZone}
          onClose={closeDetails}
          onRetry={retryDetails}
          onCheckIn={(id) => void checkInAppointment(id)}
          onUpdateStatus={(status) => void updateAppointmentStatus(status)}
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
