import type { Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../db/prisma.js'
import { emitQueueChanged } from '../realtime/socketServer.js'

const queueStatuses = ['WAITING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'TRANSFERRED'] as const
const queuePriorities = ['NORMAL', 'FOLLOW_UP', 'PRIORITY'] as const
const queueIdSchema = z.uuid()

const listQueueSchema = z.object({
  doctorId: z.uuid().optional(),
  status: z.enum(queueStatuses).optional(),
}).strict()

const walkInSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phoneNumber: z.string().trim().min(8).max(32).refine((value) => {
    const digits = value.replace(/\D/g, '')
    return digits.length >= 8 && digits.length <= 15
  }, 'Enter a valid phone number.'),
  doctorId: z.uuid(),
  preferredDoctorId: z.uuid().nullable().optional(),
  priority: z.enum(queuePriorities).default('NORMAL'),
}).strict()

const updateStatusSchema = z.object({
  status: z.enum(['IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
}).strict()

const updatePrioritySchema = z.object({
  priority: z.enum(queuePriorities),
}).strict()

const transferSchema = z.object({
  destinationDoctorId: z.uuid(),
}).strict()

const queueEntrySelect = {
  id: true,
  doctorId: true,
  patientId: true,
  appointmentId: true,
  queueDate: true,
  tokenNumber: true,
  status: true,
  priority: true,
  replacementEntryId: true,
  startedAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      fullName: true,
      phoneNumber: true,
      preferredDoctorId: true,
    },
  },
  doctor: {
    select: {
      id: true,
      consultationDurationMinutes: true,
      user: { select: { name: true } },
    },
  },
  appointment: {
    select: { id: true, scheduledAt: true },
  },
  transferredFrom: {
    select: {
      id: true,
      tokenNumber: true,
      status: true,
      doctor: { select: { id: true, user: { select: { name: true } } } },
    },
  },
  replacementEntry: {
    select: {
      id: true,
      tokenNumber: true,
      status: true,
      doctor: { select: { id: true, user: { select: { name: true } } } },
    },
  },
} as const

const eventSelect = {
  id: true,
  eventType: true,
  fromStatus: true,
  toStatus: true,
  fromPriority: true,
  toPriority: true,
  replacementEntryId: true,
  occurredAt: true,
  queueEntry: {
    select: {
      id: true,
      tokenNumber: true,
      status: true,
      patient: { select: { id: true, fullName: true } },
      doctor: { select: { id: true, user: { select: { name: true } } } },
    },
  },
  replacementEntry: {
    select: {
      id: true,
      tokenNumber: true,
      doctor: { select: { id: true, user: { select: { name: true } } } },
    },
  },
} as const

type QueueTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

function getUser(request: Request, response: Response) {
  const user = request.authenticatedUser
  if (!user) {
    response.status(401).json({ message: 'Authentication is required.' })
    return null
  }
  return user
}

function getQueueId(value: string | string[] | undefined, response: Response): string | null {
  if (typeof value !== 'string' || !queueIdSchema.safeParse(value).success) {
    response.status(400).json({ message: 'A valid queue entry ID is required.' })
    return null
  }
  return value
}

function normalizePhone(value: string): string {
  return value.replace(/\D/g, '')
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

function dateOnlyValue(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function isRetryableTransactionError(error: unknown): boolean {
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

async function retryTransaction<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await work()
    } catch (error) {
      if (!isRetryableTransactionError(error) || attempt === 4) throw error
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)))
    }
  }
  throw new Error('Queue transaction retry limit exceeded.')
}

async function getTodayQueueDate(transaction: QueueTransaction, clinicId: string): Promise<Date | null> {
  const clinic = await transaction.clinic.findUnique({
    where: { id: clinicId },
    select: { timezone: true },
  })
  return clinic ? dateOnlyValue(dateKeyInTimezone(new Date(), clinic.timezone)) : null
}

async function nextToken(
  transaction: QueueTransaction,
  clinicId: string,
  doctorId: string,
  queueDate: Date,
): Promise<number> {
  const result = await transaction.queueEntry.aggregate({
    where: { clinicId, doctorId, queueDate },
    _max: { tokenNumber: true },
  })
  return (result._max.tokenNumber ?? 0) + 1
}

async function findPatientByNormalizedPhone(
  transaction: QueueTransaction,
  clinicId: string,
  phoneNumber: string,
): Promise<{ id: string; fullName: string; phoneNumber: string; preferredDoctorId: string | null } | null> {
  const records = await transaction.patient.findMany({
    where: { clinicId },
    select: { id: true, fullName: true, phoneNumber: true, preferredDoctorId: true },
  })
  const normalized = normalizePhone(phoneNumber)
  return records.find((patient) => normalizePhone(patient.phoneNumber) === normalized) ?? null
}

export async function listQueue(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return

  const input = listQueueSchema.safeParse(request.query)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid queue filters.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const ownDoctor = user.role === 'DOCTOR'
    ? await prisma.doctor.findFirst({
        where: { clinicId: user.clinicId, userId: user.id },
        select: { id: true },
      })
    : null
  if (user.role === 'DOCTOR' && !ownDoctor) {
    response.status(403).json({ message: 'A doctor profile is required to access a queue.' })
    return
  }
  if (ownDoctor && input.data.doctorId && input.data.doctorId !== ownDoctor.id) {
    response.status(403).json({ message: 'Doctors may only access their own queue.' })
    return
  }

  const queueDate = await prisma.$transaction((transaction) => getTodayQueueDate(transaction, user.clinicId))
  if (!queueDate) {
    response.status(401).json({ message: 'Your clinic could not be verified.' })
    return
  }

  const doctorId = ownDoctor?.id ?? input.data.doctorId
  const where = {
    clinicId: user.clinicId,
    queueDate,
    ...(doctorId ? { doctorId } : {}),
    ...(input.data.status ? { status: input.data.status } : {}),
  }
  const [entries, events] = await Promise.all([
    prisma.queueEntry.findMany({
      where,
      select: queueEntrySelect,
      orderBy: [{ doctorId: 'asc' }, { tokenNumber: 'asc' }],
    }),
    prisma.queueEvent.findMany({
      where: {
        clinicId: user.clinicId,
        queueEntry: {
          queueDate,
          ...(ownDoctor ? { doctorId: ownDoctor.id } : {}),
        },
      },
      select: eventSelect,
      orderBy: { occurredAt: 'desc' },
      take: 30,
    }),
  ])

  const now = Date.now()
  const entriesWithEstimate = entries.map((entry) => {
    const activeBefore = entries.filter((candidate) =>
      candidate.doctorId === entry.doctorId
      && candidate.status === 'IN_PROGRESS'
      && candidate.id !== entry.id,
    )
    const waitingAhead = entry.status === 'WAITING'
      ? entries.filter((candidate) =>
          candidate.doctorId === entry.doctorId
          && candidate.status === 'WAITING'
          && candidate.tokenNumber < entry.tokenNumber,
        ).length
      : 0
    const remainingConsultationMinutes = activeBefore.reduce((total, active) => {
      if (!active.startedAt) return total + active.doctor.consultationDurationMinutes
      const elapsedMinutes = Math.floor((now - active.startedAt.getTime()) / 60_000)
      return total + Math.max(0, active.doctor.consultationDurationMinutes - elapsedMinutes)
    }, 0)
    return {
      ...entry,
      waitingEstimateMinutes: entry.status === 'WAITING'
        ? waitingAhead * entry.doctor.consultationDurationMinutes + remainingConsultationMinutes
        : 0,
      patientsAhead: waitingAhead + activeBefore.length,
      estimateIsApproximate: true,
    }
  })

  response.json({
    queueDate,
    entries: entriesWithEstimate,
    events,
  })
}

export async function registerWalkIn(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return
  if (user.role !== 'CLINIC_STAFF') {
    response.status(403).json({ message: 'Clinic staff access is required.' })
    return
  }

  const input = walkInSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid walk-in details.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const result = await retryTransaction(() => prisma.$transaction(async (transaction) => {
    const doctor = await transaction.doctor.findFirst({
      where: { id: input.data.doctorId, clinicId: user.clinicId, isActive: true },
      select: { id: true },
    })
    if (!doctor) return { kind: 'invalid-doctor' as const }

    const preferredDoctorId = input.data.preferredDoctorId === undefined
      ? input.data.doctorId
      : input.data.preferredDoctorId
    if (preferredDoctorId) {
      const preferredDoctor = await transaction.doctor.findFirst({
        where: { id: preferredDoctorId, clinicId: user.clinicId, isActive: true },
        select: { id: true },
      })
      if (!preferredDoctor) return { kind: 'invalid-preferred-doctor' as const }
    }

    const existing = await findPatientByNormalizedPhone(transaction, user.clinicId, input.data.phoneNumber)
    const patient = existing
      ? await transaction.patient.update({
          where: { id: existing.id },
          data: {
            fullName: input.data.fullName,
            phoneNumber: input.data.phoneNumber,
            ...(input.data.preferredDoctorId !== undefined || !existing.preferredDoctorId
              ? { preferredDoctorId }
              : {}),
          },
          select: { id: true, fullName: true, phoneNumber: true },
        })
      : await transaction.patient.create({
          data: {
            clinicId: user.clinicId,
            fullName: input.data.fullName,
            phoneNumber: input.data.phoneNumber,
            preferredDoctorId,
          },
          select: { id: true, fullName: true, phoneNumber: true },
        })

    const queueDate = await getTodayQueueDate(transaction, user.clinicId)
    if (!queueDate) return { kind: 'clinic-not-found' as const }
    const queueEntry = await transaction.queueEntry.create({
      data: {
        clinicId: user.clinicId,
        doctorId: doctor.id,
        patientId: patient.id,
        queueDate,
        tokenNumber: await nextToken(transaction, user.clinicId, doctor.id, queueDate),
        priority: input.data.priority,
      },
      select: { id: true, doctorId: true, queueDate: true, tokenNumber: true, status: true, priority: true },
    })
    await transaction.queueEvent.create({
      data: {
        clinicId: user.clinicId,
        patientId: patient.id,
        queueEntryId: queueEntry.id,
        actorUserId: user.id,
        eventType: 'CREATED',
        toStatus: 'WAITING',
        toPriority: input.data.priority,
      },
    })
    return { kind: 'created' as const, patient, queueEntry, reusedPatient: Boolean(existing) }
  }, { isolationLevel: 'Serializable', maxWait: 10_000 }))

  if (result.kind === 'invalid-doctor') {
    response.status(400).json({ message: 'The doctor is unavailable or does not belong to your clinic.' })
    return
  }
  if (result.kind === 'invalid-preferred-doctor') {
    response.status(400).json({ message: 'The preferred doctor is unavailable or does not belong to your clinic.' })
    return
  }
  if (result.kind === 'clinic-not-found') {
    response.status(401).json({ message: 'Your clinic could not be verified.' })
    return
  }
  emitQueueChanged({
    clinicId: user.clinicId,
    doctorIds: [result.queueEntry.doctorId],
    category: 'CREATED',
  })
  response.status(201).json(result)
}

export async function updateQueueStatus(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return
  const id = getQueueId(request.params.id, response)
  if (!id) return
  const input = updateStatusSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({ message: 'Please provide a valid queue status.' })
    return
  }

  const ownDoctor = user.role === 'DOCTOR'
    ? await prisma.doctor.findFirst({ where: { clinicId: user.clinicId, userId: user.id }, select: { id: true } })
    : null
  if (user.role === 'DOCTOR' && !ownDoctor) {
    response.status(403).json({ message: 'A doctor profile is required to manage a queue.' })
    return
  }

  const result = await prisma.$transaction(async (transaction) => {
    const entry = await transaction.queueEntry.findFirst({
      where: {
        id,
        clinicId: user.clinicId,
        ...(ownDoctor ? { doctorId: ownDoctor.id } : {}),
      },
      select: { id: true, patientId: true, doctorId: true, status: true, updatedAt: true },
    })
    if (!entry) return { kind: 'not-found' as const }

    const allowed = entry.status === 'WAITING'
      ? ['IN_PROGRESS', 'CANCELLED'].includes(input.data.status)
      : entry.status === 'IN_PROGRESS'
        ? ['COMPLETED', 'CANCELLED'].includes(input.data.status)
        : false
    if (!allowed) return { kind: 'invalid-transition' as const }

    const now = new Date()
    const update = await transaction.queueEntry.updateMany({
      where: { id, clinicId: user.clinicId, status: entry.status, updatedAt: entry.updatedAt },
      data: {
        status: input.data.status,
        ...(input.data.status === 'IN_PROGRESS' ? { startedAt: now } : {}),
        ...(input.data.status === 'COMPLETED' ? { completedAt: now } : {}),
      },
    })
    if (update.count !== 1) return { kind: 'conflict' as const }

    await transaction.queueEvent.create({
      data: {
        clinicId: user.clinicId,
        patientId: entry.patientId,
        queueEntryId: entry.id,
        actorUserId: user.id,
        eventType: 'STATUS_CHANGED',
        fromStatus: entry.status,
        toStatus: input.data.status,
      },
    })
    return { kind: 'updated' as const, id: entry.id, doctorId: entry.doctorId }
  }, { maxWait: 10_000 })

  if (result.kind === 'not-found') {
    response.status(404).json({ message: 'Queue entry not found.' })
    return
  }
  if (result.kind === 'invalid-transition') {
    response.status(409).json({ message: 'The requested queue status transition is not allowed.' })
    return
  }
  if (result.kind === 'conflict') {
    response.status(409).json({ message: 'The queue entry changed during this update. Refresh and retry.' })
    return
  }
  emitQueueChanged({
    clinicId: user.clinicId,
    doctorIds: [result.doctorId],
    category: 'STATUS_CHANGED',
  })
  const updatedEntry = await prisma.queueEntry.findFirst({
    where: { id: result.id, clinicId: user.clinicId },
    select: queueEntrySelect,
  })
  if (!updatedEntry) {
    response.status(404).json({ message: 'Queue entry not found.' })
    return
  }
  response.json({ entry: updatedEntry })
}

export async function updateQueuePriority(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return
  if (user.role !== 'CLINIC_STAFF') {
    response.status(403).json({ message: 'Clinic staff access is required to change queue priority.' })
    return
  }
  const id = getQueueId(request.params.id, response)
  if (!id) return
  const input = updatePrioritySchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({ message: 'Please provide a valid queue priority.' })
    return
  }

  const result = await prisma.$transaction(async (transaction) => {
    const entry = await transaction.queueEntry.findFirst({
      where: { id, clinicId: user.clinicId },
      select: { id: true, patientId: true, doctorId: true, status: true, priority: true, updatedAt: true },
    })
    if (!entry) return { kind: 'not-found' as const }
    if (entry.status !== 'WAITING') return { kind: 'not-editable' as const }
    if (entry.priority === input.data.priority) {
      return { kind: 'updated' as const, id: entry.id, doctorId: entry.doctorId, changed: false }
    }

    const update = await transaction.queueEntry.updateMany({
      where: { id, clinicId: user.clinicId, status: 'WAITING', priority: entry.priority, updatedAt: entry.updatedAt },
      data: { priority: input.data.priority },
    })
    if (update.count !== 1) return { kind: 'conflict' as const }

    await transaction.queueEvent.create({
      data: {
        clinicId: user.clinicId,
        patientId: entry.patientId,
        queueEntryId: entry.id,
        actorUserId: user.id,
        eventType: 'PRIORITY_CHANGED',
        fromPriority: entry.priority,
        toPriority: input.data.priority,
      },
    })
    return { kind: 'updated' as const, id: entry.id, doctorId: entry.doctorId, changed: true }
  }, { maxWait: 10_000 })

  if (result.kind === 'not-found') {
    response.status(404).json({ message: 'Queue entry not found.' })
    return
  }
  if (result.kind === 'not-editable') {
    response.status(409).json({ message: 'Priority can only be changed while a queue entry is waiting.' })
    return
  }
  if (result.kind === 'conflict') {
    response.status(409).json({ message: 'The queue entry changed during this update. Refresh and retry.' })
    return
  }
  if (result.changed) {
    emitQueueChanged({
      clinicId: user.clinicId,
      doctorIds: [result.doctorId],
      category: 'PRIORITY_CHANGED',
    })
  }
  const updatedEntry = await prisma.queueEntry.findFirst({
    where: { id: result.id, clinicId: user.clinicId },
    select: queueEntrySelect,
  })
  if (!updatedEntry) {
    response.status(404).json({ message: 'Queue entry not found.' })
    return
  }
  response.json({ entry: updatedEntry })
}

export async function transferQueueEntry(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return
  if (user.role !== 'CLINIC_STAFF') {
    response.status(403).json({ message: 'Clinic staff access is required to transfer patients.' })
    return
  }
  const id = getQueueId(request.params.id, response)
  if (!id) return
  const input = transferSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({ message: 'Please provide a valid transfer destination and reason.' })
    return
  }

  const result = await retryTransaction(() => prisma.$transaction(async (transaction) => {
    const original = await transaction.queueEntry.findFirst({
      where: { id, clinicId: user.clinicId },
      select: {
        id: true,
        patientId: true,
        doctorId: true,
        appointmentId: true,
        queueDate: true,
        tokenNumber: true,
        status: true,
        priority: true,
        updatedAt: true,
        patient: { select: { fullName: true } },
        doctor: { select: { user: { select: { name: true } } } },
      },
    })
    if (!original) return { kind: 'not-found' as const }
    if (original.status !== 'WAITING') return { kind: 'not-transferable' as const }
    if (original.doctorId === input.data.destinationDoctorId) return { kind: 'same-doctor' as const }

    const destinationDoctor = await transaction.doctor.findFirst({
      where: { id: input.data.destinationDoctorId, clinicId: user.clinicId, isActive: true },
      select: { id: true, user: { select: { name: true } } },
    })
    if (!destinationDoctor) return { kind: 'invalid-doctor' as const }

    const replacement = await transaction.queueEntry.create({
      data: {
        clinicId: user.clinicId,
        doctorId: destinationDoctor.id,
        patientId: original.patientId,
        appointmentId: original.appointmentId,
        queueDate: original.queueDate,
        tokenNumber: await nextToken(transaction, user.clinicId, destinationDoctor.id, original.queueDate),
        priority: original.priority,
      },
      select: { id: true, tokenNumber: true, status: true, doctorId: true, queueDate: true },
    })

    const updatedOriginal = await transaction.queueEntry.updateMany({
      where: { id, clinicId: user.clinicId, status: 'WAITING', updatedAt: original.updatedAt },
      data: { status: 'TRANSFERRED', replacementEntryId: replacement.id },
    })
    if (updatedOriginal.count !== 1) return { kind: 'conflict' as const }

    await transaction.queueEvent.createMany({
      data: [
        {
          clinicId: user.clinicId,
          patientId: original.patientId,
          queueEntryId: original.id,
          actorUserId: user.id,
          eventType: 'TRANSFERRED',
          fromStatus: 'WAITING',
          toStatus: 'TRANSFERRED',
          replacementEntryId: replacement.id,
        },
        {
          clinicId: user.clinicId,
          patientId: original.patientId,
          queueEntryId: replacement.id,
          actorUserId: user.id,
          eventType: 'CREATED',
          toStatus: 'WAITING',
          toPriority: original.priority,
        },
      ],
    })

    return {
      kind: 'transferred' as const,
      eventDoctorIds: [original.doctorId, destinationDoctor.id],
      original: {
        id: original.id,
        tokenNumber: original.tokenNumber,
        patientName: original.patient.fullName,
        doctorName: original.doctor.user.name,
      },
      replacement: { ...replacement, doctorName: destinationDoctor.user.name },
    }
  }, { isolationLevel: 'Serializable', maxWait: 10_000 }))

  if (result.kind === 'not-found') {
    response.status(404).json({ message: 'Queue entry not found.' })
    return
  }
  if (result.kind === 'not-transferable') {
    response.status(409).json({ message: 'Only waiting queue entries can be transferred.' })
    return
  }
  if (result.kind === 'same-doctor') {
    response.status(400).json({ message: 'Choose a different destination doctor.' })
    return
  }
  if (result.kind === 'invalid-doctor') {
    response.status(400).json({ message: 'The destination doctor is unavailable or does not belong to your clinic.' })
    return
  }
  if (result.kind === 'conflict') {
    response.status(409).json({ message: 'The queue entry changed during transfer. Refresh and retry.' })
    return
  }
  const { eventDoctorIds, ...responseResult } = result
  emitQueueChanged({
    clinicId: user.clinicId,
    doctorIds: eventDoctorIds,
    category: 'TRANSFERRED',
  })
  response.status(201).json(responseResult)
}

export async function getQueueHistory(request: Request, response: Response): Promise<void> {
  const user = getUser(request, response)
  if (!user) return
  const id = getQueueId(request.params.id, response)
  if (!id) return

  const ownDoctor = user.role === 'DOCTOR'
    ? await prisma.doctor.findFirst({ where: { clinicId: user.clinicId, userId: user.id }, select: { id: true } })
    : null
  if (user.role === 'DOCTOR' && !ownDoctor) {
    response.status(403).json({ message: 'A doctor profile is required to access queue history.' })
    return
  }

  const entry = await prisma.queueEntry.findFirst({
    where: {
      id,
      clinicId: user.clinicId,
      ...(ownDoctor ? { doctorId: ownDoctor.id } : {}),
    },
    select: {
      ...queueEntrySelect,
    },
  })
  if (!entry) {
    response.status(404).json({ message: 'Queue entry not found.' })
    return
  }
  const relatedEntryIds = [
    entry.id,
    entry.transferredFrom?.id,
    entry.replacementEntry?.id,
  ].filter((relatedId): relatedId is string => Boolean(relatedId))
  const events = await prisma.queueEvent.findMany({
    where: { clinicId: user.clinicId, queueEntryId: { in: relatedEntryIds } },
    select: eventSelect,
    orderBy: { occurredAt: 'asc' },
  })
  response.json({ entry: { ...entry, events } })
}
