import type { Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../db/prisma.js'
import { emitQueueChanged } from '../realtime/socketServer.js'

const appointmentStatuses = [
  'SCHEDULED',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const

type AppointmentStatus = typeof appointmentStatuses[number]

const appointmentIdSchema = z.uuid()

const listAppointmentsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  doctorId: z.uuid().optional(),
  status: z.enum(appointmentStatuses).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).strict()

const createAppointmentSchema = z.object({
  patientId: z.uuid(),
  doctorId: z.uuid(),
  scheduledAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
}).strict()

const updateAppointmentSchema = z.object({
  scheduledAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)).optional(),
  doctorId: z.uuid().optional(),
  status: z.enum(appointmentStatuses).optional(),
}).strict().refine((data) => Object.keys(data).length > 0, 'At least one field must be provided.')

const appointmentSelect = {
  id: true,
  scheduledAt: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      fullName: true,
      phoneNumber: true,
    },
  },
  doctor: {
    select: {
      id: true,
      specialization: true,
      user: { select: { name: true } },
    },
  },
} as const

const queueHistorySelect = {
  id: true,
  queueDate: true,
  tokenNumber: true,
  status: true,
  priority: true,
  replacementEntryId: true,
  createdAt: true,
  doctor: {
    select: {
      id: true,
      user: { select: { name: true } },
    },
  },
  transferredFrom: {
    select: {
      id: true,
      queueDate: true,
      tokenNumber: true,
      doctor: { select: { user: { select: { name: true } } } },
    },
  },
  replacementEntry: {
    select: {
      id: true,
      queueDate: true,
      tokenNumber: true,
      doctor: { select: { user: { select: { name: true } } } },
    },
  },
  events: {
    select: {
      id: true,
      eventType: true,
      fromStatus: true,
      toStatus: true,
      fromPriority: true,
      toPriority: true,
      replacementEntryId: true,
      occurredAt: true,
    },
    orderBy: { occurredAt: 'asc' as const },
  },
} as const

function getUser(request: Request, response: Response) {
  const user = request.authenticatedUser
  if (!user) {
    response.status(401).json({ message: 'Authentication is required.' })
    return null
  }
  return user
}

function getAppointmentId(value: string | string[] | undefined, response: Response): string | null {
  if (typeof value !== 'string' || !appointmentIdSchema.safeParse(value).success) {
    response.status(400).json({ message: 'A valid appointment ID is required.' })
    return null
  }
  return value
}

function doctorScope(user: NonNullable<Request['authenticatedUser']>) {
  return user.role === 'DOCTOR' ? { doctor: { userId: user.id } } : {}
}

function parseDateKey(value: string): { year: number; month: number; day: number } | null {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null
  return { year, month, day }
}

function dateKeyInTimezone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function localMidnightAsUtc(dateKey: string, timeZone: string): Date {
  const parts = parseDateKey(dateKey)
  if (!parts) throw new Error('Invalid local date.')

  const target = Date.UTC(parts.year, parts.month - 1, parts.day)
  let candidate = target
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const values = Object.fromEntries(
      formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]),
    )
    const represented = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    )
    candidate += target - represented
  }
  return new Date(candidate)
}

function nextDateKey(dateKey: string): string {
  const parts = parseDateKey(dateKey)
  if (!parts) throw new Error('Invalid local date.')
  const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1))
  return next.toISOString().slice(0, 10)
}

function dateOnlyValue(dateKey: string): Date {
  const parts = parseDateKey(dateKey)
  if (!parts) throw new Error('Invalid local date.')
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day))
}

function isUniqueOrSerializationConflict(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false

  const codes: string[] = []
  if ('code' in error && typeof error.code === 'string') codes.push(error.code)
  if ('meta' in error && typeof error.meta === 'object' && error.meta !== null) {
    const meta = error.meta
    if ('code' in meta && typeof meta.code === 'string') codes.push(meta.code)
  }
  if ('cause' in error && typeof error.cause === 'object' && error.cause !== null) {
    const cause = error.cause
    if ('code' in cause && typeof cause.code === 'string') codes.push(cause.code)
  }

  return codes.some((code) => ['P2002', 'P2034', '23505', '40001'].includes(code))
}

function isStatusTransitionAllowed(from: AppointmentStatus, to: AppointmentStatus): boolean {
  const allowed: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
    SCHEDULED: ['CONFIRMED', 'CANCELLED', 'NO_SHOW'],
    CONFIRMED: ['CANCELLED', 'NO_SHOW'],
    CHECKED_IN: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: [],
  }
  return allowed[from].includes(to)
}

export async function listAppointments(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return

  const input = listAppointmentsSchema.safeParse(request.query)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid appointment filters and pagination values.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const { date, doctorId, status, search, page, pageSize } = input.data
  const clinic = await prisma.clinic.findUnique({
    where: { id: user.clinicId },
    select: { timezone: true },
  })
  if (!clinic) {
    response.status(401).json({ message: 'Your clinic could not be verified.' })
    return
  }

  if (date && !parseDateKey(date)) {
    response.status(400).json({ message: 'Please provide a valid appointment date.' })
    return
  }

  const where = {
    clinicId: user.clinicId,
    ...doctorScope(user),
    ...(doctorId ? { doctorId } : {}),
    ...(status ? { status } : {}),
    ...(date
      ? {
          scheduledAt: {
            gte: localMidnightAsUtc(date, clinic.timezone),
            lt: localMidnightAsUtc(nextDateKey(date), clinic.timezone),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { patient: { fullName: { contains: search, mode: 'insensitive' as const } } },
            { patient: { phoneNumber: { contains: search, mode: 'insensitive' as const } } },
          ],
        }
      : {}),
  }

  const [appointments, total] = await prisma.$transaction([
    prisma.appointment.findMany({
      where,
      select: appointmentSelect,
      orderBy: { scheduledAt: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.appointment.count({ where }),
  ])

  response.json({
    appointments,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  })
}

export async function createAppointment(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return

  const input = createAppointmentSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide a valid patient, doctor and appointment time.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const [patient, doctor] = await Promise.all([
    prisma.patient.findFirst({
      where: { id: input.data.patientId, clinicId: user.clinicId },
      select: { id: true },
    }),
    prisma.doctor.findFirst({
      where: { id: input.data.doctorId, clinicId: user.clinicId, isActive: true },
      select: { id: true },
    }),
  ])
  if (!patient) {
    response.status(400).json({ message: 'The patient does not belong to your clinic.' })
    return
  }
  if (!doctor) {
    response.status(400).json({ message: 'The doctor is unavailable or does not belong to your clinic.' })
    return
  }

  const appointment = await prisma.appointment.create({
    data: {
      clinicId: user.clinicId,
      patientId: patient.id,
      doctorId: doctor.id,
      scheduledAt: input.data.scheduledAt,
      status: 'SCHEDULED',
    },
    select: appointmentSelect,
  })

  response.status(201).json({ appointment })
}

export async function getAppointment(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return

  const id = getAppointmentId(request.params.id, response)
  if (!id) return

  const appointment = await prisma.appointment.findFirst({
    where: { id, clinicId: user.clinicId, ...doctorScope(user) },
    select: {
      ...appointmentSelect,
      queueEntries: {
        where: { clinicId: user.clinicId },
        select: queueHistorySelect,
        orderBy: [{ queueDate: 'desc' }, { createdAt: 'desc' }],
      },
    },
  })
  if (!appointment) {
    response.status(404).json({ message: 'Appointment not found.' })
    return
  }

  response.json({ appointment })
}

export async function updateAppointment(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return

  const id = getAppointmentId(request.params.id, response)
  if (!id) return

  const input = updateAppointmentSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid appointment updates.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const result = await prisma.$transaction(async (transaction) => {
    const existing = await transaction.appointment.findFirst({
      where: { id, clinicId: user.clinicId },
      select: { status: true, updatedAt: true },
    })
    if (!existing) return { kind: 'not-found' as const }

    if (
      (input.data.scheduledAt !== undefined || input.data.doctorId !== undefined)
      && !['SCHEDULED', 'CONFIRMED'].includes(existing.status)
    ) return { kind: 'not-editable' as const }

    if (input.data.status && !isStatusTransitionAllowed(existing.status, input.data.status)) {
      return { kind: 'invalid-transition' as const }
    }

    if (input.data.doctorId) {
      const doctor = await transaction.doctor.findFirst({
        where: { id: input.data.doctorId, clinicId: user.clinicId, isActive: true },
        select: { id: true },
      })
      if (!doctor) return { kind: 'invalid-doctor' as const }
    }

    const updated = await transaction.appointment.updateMany({
      where: { id, clinicId: user.clinicId, status: existing.status, updatedAt: existing.updatedAt },
      data: {
        ...(input.data.scheduledAt ? { scheduledAt: input.data.scheduledAt } : {}),
        ...(input.data.doctorId ? { doctorId: input.data.doctorId } : {}),
        ...(input.data.status ? { status: input.data.status } : {}),
      },
    })
    if (updated.count !== 1) return { kind: 'conflict' as const }

    const appointment = await transaction.appointment.findFirst({
      where: { id, clinicId: user.clinicId },
      select: appointmentSelect,
    })
    return appointment ? { kind: 'updated' as const, appointment } : { kind: 'not-found' as const }
  }, { maxWait: 10_000 })

  if (result.kind === 'not-found') {
    response.status(404).json({ message: 'Appointment not found.' })
    return
  }
  if (result.kind === 'invalid-doctor') {
    response.status(400).json({ message: 'The doctor is unavailable or does not belong to your clinic.' })
    return
  }
  if (result.kind === 'not-editable') {
    response.status(409).json({ message: 'Appointments can only be rescheduled before check-in.' })
    return
  }
  if (result.kind === 'invalid-transition') {
    response.status(409).json({ message: 'The requested appointment status transition is not allowed.' })
    return
  }
  if (result.kind === 'conflict') {
    response.status(409).json({ message: 'The appointment changed while you were updating it. Reload and try again.' })
    return
  }

  response.json({ appointment: result.appointment })
}

export async function checkInAppointment(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return

  const id = getAppointmentId(request.params.id, response)
  if (!id) return

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const result = await prisma.$transaction(async (transaction) => {
        const appointment = await transaction.appointment.findFirst({
          where: { id, clinicId: user.clinicId },
          select: { id: true, status: true, patientId: true, doctorId: true },
        })
        if (!appointment) return { kind: 'not-found' as const }

        if (appointment.status === 'CHECKED_IN') {
          const existingEntry = await transaction.queueEntry.findFirst({
            where: { appointmentId: id, clinicId: user.clinicId },
            select: { id: true, queueDate: true, tokenNumber: true, status: true, doctorId: true },
            orderBy: { createdAt: 'asc' },
          })
          return existingEntry
            ? { kind: 'already-checked-in' as const, queueEntry: existingEntry }
            : { kind: 'missing-lineage' as const }
        }

        if (!['SCHEDULED', 'CONFIRMED'].includes(appointment.status)) {
          return { kind: 'invalid-status' as const }
        }

        const transitioned = await transaction.appointment.updateMany({
          where: {
            id,
            clinicId: user.clinicId,
            status: { in: ['SCHEDULED', 'CONFIRMED'] },
          },
          data: { status: 'CHECKED_IN' },
        })
        if (transitioned.count !== 1) {
          const existingEntry = await transaction.queueEntry.findFirst({
            where: { appointmentId: id, clinicId: user.clinicId },
            select: { id: true, queueDate: true, tokenNumber: true, status: true, doctorId: true },
            orderBy: { createdAt: 'asc' },
          })
          return existingEntry
            ? { kind: 'already-checked-in' as const, queueEntry: existingEntry }
            : { kind: 'conflict' as const }
        }

        const [clinic, now] = await Promise.all([
          transaction.clinic.findUnique({
            where: { id: user.clinicId },
            select: { timezone: true },
          }),
          Promise.resolve(new Date()),
        ])
        if (!clinic) return { kind: 'not-found' as const }

        const queueDateKey = dateKeyInTimezone(now, clinic.timezone)
        const queueDate = dateOnlyValue(queueDateKey)
        const highestToken = await transaction.queueEntry.aggregate({
          where: {
            clinicId: user.clinicId,
            doctorId: appointment.doctorId,
            queueDate,
          },
          _max: { tokenNumber: true },
        })

        const queueEntry = await transaction.queueEntry.create({
          data: {
            clinicId: user.clinicId,
            doctorId: appointment.doctorId,
            patientId: appointment.patientId,
            appointmentId: appointment.id,
            queueDate,
            tokenNumber: (highestToken._max.tokenNumber ?? 0) + 1,
          },
          select: { id: true, queueDate: true, tokenNumber: true, status: true, doctorId: true },
        })

        await transaction.queueEvent.create({
          data: {
            clinicId: user.clinicId,
            patientId: appointment.patientId,
            queueEntryId: queueEntry.id,
            actorUserId: user.id,
            eventType: 'CREATED',
            toStatus: 'WAITING',
          },
        })

        return { kind: 'checked-in' as const, queueEntry }
      }, { isolationLevel: 'Serializable', maxWait: 10_000 })

      if (result.kind === 'not-found') {
        response.status(404).json({ message: 'Appointment not found.' })
        return
      }
      if (result.kind === 'invalid-status') {
        response.status(409).json({ message: 'Only scheduled or confirmed appointments can be checked in.' })
        return
      }
      if (result.kind === 'missing-lineage') {
        response.status(409).json({ message: 'This appointment is checked in but has no queue entry. Contact support.' })
        return
      }
      if (result.kind === 'conflict') {
        response.status(409).json({ message: 'The appointment changed during check-in. Reload and try again.' })
        return
      }

      if (result.kind === 'checked-in') {
        emitQueueChanged({
          clinicId: user.clinicId,
          doctorIds: [result.queueEntry.doctorId],
          category: 'CREATED',
        })
      }
      response.status(result.kind === 'checked-in' ? 201 : 200).json({
        appointment: { id, status: 'CHECKED_IN' },
        queueEntry: result.queueEntry,
      })
      return
    } catch (error) {
      if (!isUniqueOrSerializationConflict(error)) throw error
      if (attempt === 4) {
        response.status(409).json({ message: 'Check-in is busy. Please retry in a moment.' })
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)))
    }
  }
}
