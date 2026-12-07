import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NewAppointmentModal } from '../components/appointments/NewAppointmentModal'
import { AppointmentTable } from '../components/appointments/AppointmentTable'
import type { DoctorAvailabilityItem } from '../types'
import type { AppointmentRecord } from '../types/appointments'

const doctor: DoctorAvailabilityItem = {
  id: 'doctor-id',
  name: 'Dr. Example',
  email: 'doctor@example.test',
  initials: 'DE',
  specialization: 'General practice',
  consultationDurationMinutes: 15,
  isActive: true,
  status: 'Active',
  avatarTone: 'blue',
}

const appointment: AppointmentRecord = {
  id: 'appointment-id',
  scheduledAt: '2026-12-07T10:00:00.000Z',
  status: 'SCHEDULED',
  createdAt: '2026-12-07T09:00:00.000Z',
  updatedAt: '2026-12-07T09:00:00.000Z',
  patient: { id: 'patient-id', fullName: 'Patient Example', phoneNumber: '1234567890' },
  doctor: { id: doctor.id, specialization: doctor.specialization, user: { name: doctor.name } },
}

function response(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body } as Response)
}

describe('appointment interactions', () => {
  it('selects a registered patient and doctor before submitting a booking', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({
      patients: [{
        id: 'patient-id',
        fullName: 'Patient Example',
        phoneNumber: '1234567890',
        preferredDoctorId: doctor.id,
        preferredDoctor: null,
        createdAt: '2026-12-07T09:00:00.000Z',
        appointmentCount: 0,
        queueEntryCount: 0,
      }],
      pagination: { page: 1, pageSize: 8, total: 1, totalPages: 1 },
    })))
    const onSave = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()

    render(
      <NewAppointmentModal
        doctors={[doctor]}
        doctorsLoading={false}
        doctorsError=""
        defaultDate="2026-12-07"
        timeZone="UTC"
        onClose={vi.fn()}
        onSave={onSave}
      />,
    )

    await user.click(await screen.findByRole('button', { name: /Patient Example/ }))
    await user.selectOptions(screen.getByLabelText('Doctor'), doctor.id)
    fireEvent.change(screen.getByLabelText('Appointment date'), { target: { value: '2026-12-07' } })
    fireEvent.change(screen.getByLabelText('Appointment time'), { target: { value: '10:30' } })
    await user.click(screen.getByRole('button', { name: 'Save appointment' }))

    await waitFor(() => expect(onSave).toHaveBeenCalledOnce())
    expect(onSave.mock.calls[0][0]).toMatchObject({
      patientId: 'patient-id',
      doctorId: doctor.id,
      date: '2026-12-07',
    })
    expect(new Date(onSave.mock.calls[0][0].scheduledAt).toISOString()).toBe('2026-12-07T10:30:00.000Z')
  })

  it('starts check-in from an eligible appointment row', async () => {
    const onCheckIn = vi.fn()
    const user = userEvent.setup()

    render(
      <AppointmentTable
        appointments={[appointment]}
        canManage
        checkingInId={null}
        timeZone="UTC"
        onCheckIn={onCheckIn}
        onSelect={vi.fn()}
      />,
    )

    await user.click(screen.getAllByRole('button', { name: 'Check in' })[0])
    expect(onCheckIn).toHaveBeenCalledWith(appointment.id)
  })
})
