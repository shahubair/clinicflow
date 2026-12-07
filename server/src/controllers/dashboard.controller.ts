import type { Request, Response } from 'express'
import { prisma } from '../db/prisma.js'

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
  const [year, month, day] = dateKey.split('-').map(Number)
  const target = Date.UTC(year, month - 1, day)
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
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10)
}

function dateOnlyValue(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

export async function getDashboard(request: Request, response: Response): Promise<void> {
  const user = request.authenticatedUser
  if (!user) {
    response.status(401).json({ message: 'Authentication is required.' })
    return
  }

  const clinic = await prisma.clinic.findUnique({
    where: { id: user.clinicId },
    select: { timezone: true },
  })
  if (!clinic) {
    response.status(401).json({ message: 'Your clinic could not be verified.' })
    return
  }

  const doctor = user.role === 'DOCTOR'
    ? await prisma.doctor.findFirst({
        where: { clinicId: user.clinicId, userId: user.id },
        select: { id: true },
      })
    : null
  if (user.role === 'DOCTOR' && !doctor) {
    response.status(403).json({ message: 'A doctor profile is required to access the dashboard.' })
    return
  }

  const now = new Date()
  const today = dateKeyInTimezone(now, clinic.timezone)
  const queueDate = dateOnlyValue(today)
  const tomorrow = nextDateKey(today)
  const appointmentWhere = {
    clinicId: user.clinicId,
    ...(doctor ? { doctorId: doctor.id } : {}),
    scheduledAt: {
      gte: localMidnightAsUtc(today, clinic.timezone),
      lt: localMidnightAsUtc(tomorrow, clinic.timezone),
    },
  }
  const queueWhere = {
    clinicId: user.clinicId,
    queueDate,
    ...(doctor ? { doctorId: doctor.id } : {}),
  }

  const [
    appointmentsToday,
    appointments,
    queueCounts,
    queueEntries,
    doctors,
    doctorQueueCounts,
    activity,
  ] = await Promise.all([
    prisma.appointment.count({ where: appointmentWhere }),
    prisma.appointment.findMany({
      where: appointmentWhere,
      select: appointmentSelect,
      orderBy: { scheduledAt: 'asc' },
      take: 6,
    }),
    prisma.queueEntry.groupBy({
      by: ['status'],
      where: {
        ...queueWhere,
        status: { in: ['WAITING', 'IN_PROGRESS', 'COMPLETED'] },
      },
      _count: { _all: true },
    }),
    prisma.queueEntry.findMany({
      where: {
        ...queueWhere,
        status: { in: ['WAITING', 'IN_PROGRESS'] },
      },
      select: {
        id: true,
        tokenNumber: true,
        status: true,
        priority: true,
        createdAt: true,
        patient: { select: { fullName: true } },
        doctor: { select: { user: { select: { name: true } } } },
      },
      orderBy: [{ doctorId: 'asc' }, { tokenNumber: 'asc' }],
      take: 8,
    }),
    prisma.doctor.findMany({
      where: {
        clinicId: user.clinicId,
        ...(doctor ? { id: doctor.id } : {}),
      },
      select: {
        id: true,
        specialization: true,
        isActive: true,
        user: { select: { name: true } },
      },
      orderBy: { user: { name: 'asc' } },
    }),
    prisma.queueEntry.groupBy({
      by: ['doctorId', 'status'],
      where: {
        ...queueWhere,
        status: { in: ['WAITING', 'IN_PROGRESS'] },
      },
      _count: { _all: true },
    }),
    prisma.queueEvent.findMany({
      where: {
        clinicId: user.clinicId,
        occurredAt: {
          gte: localMidnightAsUtc(today, clinic.timezone),
          lt: localMidnightAsUtc(tomorrow, clinic.timezone),
        },
        ...(doctor ? { queueEntry: { doctorId: doctor.id } } : {}),
      },
      select: {
        id: true,
        eventType: true,
        fromStatus: true,
        toStatus: true,
        fromPriority: true,
        toPriority: true,
        occurredAt: true,
        queueEntry: {
          select: {
            patient: { select: { fullName: true } },
            doctor: { select: { user: { select: { name: true } } } },
          },
        },
      },
      orderBy: { occurredAt: 'desc' },
      take: 6,
    }),
  ])

  const counts = { WAITING: 0, IN_PROGRESS: 0, COMPLETED: 0 }
  for (const result of queueCounts) {
    if (result.status === 'WAITING') counts.WAITING = result._count._all
    if (result.status === 'IN_PROGRESS') counts.IN_PROGRESS = result._count._all
    if (result.status === 'COMPLETED') counts.COMPLETED = result._count._all
  }

  const activeQueueCountByDoctor = new Map<string, number>()
  for (const result of doctorQueueCounts) {
    activeQueueCountByDoctor.set(
      result.doctorId,
      (activeQueueCountByDoctor.get(result.doctorId) ?? 0) + result._count._all,
    )
  }

  response.json({
    date: today,
    metrics: {
      appointmentsToday,
      patientsWaiting: counts.WAITING,
      patientsInConsultation: counts.IN_PROGRESS,
      completedConsultationsToday: counts.COMPLETED,
    },
    appointments,
    queue: queueEntries.map((entry) => ({
      ...entry,
      waitingMinutes: Math.max(0, Math.floor((now.getTime() - entry.createdAt.getTime()) / 60_000)),
    })),
    doctors: doctors.map((item) => ({
      id: item.id,
      name: item.user.name,
      specialization: item.specialization,
      isActive: item.isActive,
      currentQueueCount: activeQueueCountByDoctor.get(item.id) ?? 0,
    })),
    activity,
  })
}
