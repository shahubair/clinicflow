import type { Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../db/prisma.js'

const patientIdSchema = z.uuid()

const listPatientsSchema = z.object({
  search: z.string().trim().max(100).optional(),
  preferredDoctorId: z.union([z.uuid(), z.literal('none')]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const createPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phoneNumber: z.string().trim().min(8).max(32).refine(
    (phoneNumber) => {
      const digits = phoneNumber.replace(/\D/g, '')
      return digits.length >= 8 && digits.length <= 15
    },
    'Enter a valid phone number.',
  ),
  preferredDoctorId: z.uuid().nullable().optional(),
}).strict()

const updatePatientSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phoneNumber: z.string().trim().min(8).max(32).refine(
    (phoneNumber) => {
      const digits = phoneNumber.replace(/\D/g, '')
      return digits.length >= 8 && digits.length <= 15
    },
    'Enter a valid phone number.',
  ).optional(),
  preferredDoctorId: z.uuid().nullable().optional(),
}).strict().refine((data) => Object.keys(data).length > 0, 'At least one field must be provided.')

const patientSummarySelect = {
  id: true,
  fullName: true,
  phoneNumber: true,
  preferredDoctorId: true,
  createdAt: true,
  preferredDoctor: {
    select: {
      id: true,
      user: { select: { name: true } },
    },
  },
  _count: {
    select: {
      appointments: true,
      queueEntries: true,
    },
  },
} as const

const patientProfileSelect = {
  id: true,
  fullName: true,
  phoneNumber: true,
  preferredDoctorId: true,
  createdAt: true,
  updatedAt: true,
  preferredDoctor: {
    select: {
      id: true,
      specialization: true,
      user: { select: { name: true, email: true } },
    },
  },
  appointments: {
    select: {
      id: true,
      scheduledAt: true,
      status: true,
      doctor: {
        select: {
          id: true,
          user: { select: { name: true } },
        },
      },
    },
    orderBy: { scheduledAt: 'desc' as const },
  },
  queueEntries: {
    select: {
      id: true,
      doctorId: true,
      appointmentId: true,
      queueDate: true,
      tokenNumber: true,
      status: true,
      priority: true,
      replacementEntryId: true,
      createdAt: true,
      doctor: { select: { user: { select: { name: true } } } },
      transferredFrom: {
        select: {
          id: true,
          tokenNumber: true,
          queueDate: true,
          doctor: { select: { user: { select: { name: true } } } },
        },
      },
      replacementEntry: {
        select: {
          id: true,
          tokenNumber: true,
          queueDate: true,
          doctor: { select: { user: { select: { name: true } } } },
        },
      },
    },
    orderBy: [{ queueDate: 'desc' as const }, { createdAt: 'desc' as const }],
  },
}

type PatientTransaction = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]

function getClinicId(request: Request, response: Response): string | null {
  const clinicId = request.authenticatedUser?.clinicId
  if (!clinicId) {
    response.status(401).json({ message: 'Authentication is required.' })
    return null
  }
  return clinicId
}

function validatePatientId(value: string | string[] | undefined, response: Response): string | null {
  if (typeof value !== 'string') {
    response.status(400).json({ message: 'A valid patient ID is required.' })
    return null
  }
  const result = patientIdSchema.safeParse(value)
  if (!result.success) {
    response.status(400).json({ message: 'A valid patient ID is required.' })
    return null
  }
  return result.data
}

function normalizePhone(phoneNumber: string): string {
  return phoneNumber.replace(/\D/g, '')
}

async function phoneExists(
  transaction: PatientTransaction,
  clinicId: string,
  phoneNumber: string,
  exceptPatientId?: string,
): Promise<boolean> {
  const clinicPhones = await transaction.patient.findMany({
    where: { clinicId, ...(exceptPatientId ? { id: { not: exceptPatientId } } : {}) },
    select: { phoneNumber: true },
  })
  const normalizedPhone = normalizePhone(phoneNumber)
  return clinicPhones.some((patient) => normalizePhone(patient.phoneNumber) === normalizedPhone)
}

async function preferredDoctorExists(
  transaction: PatientTransaction,
  clinicId: string,
  preferredDoctorId: string | null | undefined,
): Promise<boolean> {
  if (!preferredDoctorId) return true
  const doctor = await transaction.doctor.findFirst({
    where: { id: preferredDoctorId, clinicId },
    select: { id: true },
  })
  return Boolean(doctor)
}

function isTransactionConflict(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error.code === 'P2034' || error.code === 'P2002')
}

function serializePatientSummary(patient: {
  id: string
  fullName: string
  phoneNumber: string
  preferredDoctorId: string | null
  createdAt: Date
  preferredDoctor: { id: string; user: { name: string } } | null
  _count: { appointments: number; queueEntries: number }
}) {
  return {
    id: patient.id,
    fullName: patient.fullName,
    phoneNumber: patient.phoneNumber,
    preferredDoctorId: patient.preferredDoctorId,
    preferredDoctor: patient.preferredDoctor
      ? { id: patient.preferredDoctor.id, name: patient.preferredDoctor.user.name }
      : null,
    createdAt: patient.createdAt,
    appointmentCount: patient._count.appointments,
    queueEntryCount: patient._count.queueEntries,
  }
}

export async function listPatients(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const input = listPatientsSchema.safeParse(request.query)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid search and pagination values.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const { search, preferredDoctorId, page, pageSize } = input.data
  const where = {
    clinicId,
    ...(preferredDoctorId === 'none'
      ? { preferredDoctorId: null }
      : preferredDoctorId
        ? { preferredDoctorId }
        : {}),
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { phoneNumber: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  }

  const [patients, total] = await prisma.$transaction([
    prisma.patient.findMany({
      where,
      select: patientSummarySelect,
      orderBy: { fullName: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.patient.count({ where }),
  ])

  response.json({
    patients: patients.map(serializePatientSummary),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  })
}

export async function createPatient(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const input = createPatientSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid patient details.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  try {
    const patient = await prisma.$transaction(async (transaction) => {
      if (!await preferredDoctorExists(transaction, clinicId, input.data.preferredDoctorId)) {
        return { kind: 'invalid-doctor' as const }
      }
      if (await phoneExists(transaction, clinicId, input.data.phoneNumber)) {
        return { kind: 'duplicate-phone' as const }
      }

      const createdPatient = await transaction.patient.create({
        data: {
          clinicId,
          fullName: input.data.fullName,
          phoneNumber: input.data.phoneNumber,
          preferredDoctorId: input.data.preferredDoctorId ?? null,
        },
        select: patientSummarySelect,
      })
      return { kind: 'created' as const, patient: createdPatient }
    }, { isolationLevel: 'Serializable', maxWait: 10_000 })

    if (patient.kind === 'invalid-doctor') {
      response.status(400).json({ message: 'The preferred doctor does not belong to your clinic.' })
      return
    }
    if (patient.kind === 'duplicate-phone') {
      response.status(409).json({ message: 'A patient with this phone number already exists in your clinic.' })
      return
    }

    response.status(201).json({ patient: serializePatientSummary(patient.patient) })
  } catch (error) {
    if (isTransactionConflict(error)) {
      response.status(409).json({ message: 'A patient with this phone number already exists in your clinic.' })
      return
    }
    throw error
  }
}

export async function getPatient(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const id = validatePatientId(request.params.id, response)
  if (!id) return

  const patient = await prisma.patient.findFirst({
    where: { id, clinicId },
    select: {
      ...patientProfileSelect,
      appointments: {
        ...patientProfileSelect.appointments,
        where: { clinicId },
      },
      queueEntries: {
        ...patientProfileSelect.queueEntries,
        where: { clinicId },
      },
    },
  })
  if (!patient) {
    response.status(404).json({ message: 'Patient not found.' })
    return
  }

  response.json({
    patient: {
      id: patient.id,
      fullName: patient.fullName,
      phoneNumber: patient.phoneNumber,
      preferredDoctorId: patient.preferredDoctorId,
      createdAt: patient.createdAt,
      updatedAt: patient.updatedAt,
      preferredDoctor: patient.preferredDoctor
        ? {
            id: patient.preferredDoctor.id,
            name: patient.preferredDoctor.user.name,
            email: patient.preferredDoctor.user.email,
            specialization: patient.preferredDoctor.specialization,
          }
        : null,
      appointments: patient.appointments.map((appointment) => ({
        id: appointment.id,
        scheduledAt: appointment.scheduledAt,
        status: appointment.status,
        doctor: {
          id: appointment.doctor.id,
          name: appointment.doctor.user.name,
        },
      })),
      queueEntries: patient.queueEntries.map((entry) => ({
        id: entry.id,
        doctorId: entry.doctorId,
        doctorName: entry.doctor.user.name,
        appointmentId: entry.appointmentId,
        queueDate: entry.queueDate,
        tokenNumber: entry.tokenNumber,
        status: entry.status,
        priority: entry.priority,
        replacementEntryId: entry.replacementEntryId,
        createdAt: entry.createdAt,
        transferredFrom: entry.transferredFrom
          ? {
              id: entry.transferredFrom.id,
              tokenNumber: entry.transferredFrom.tokenNumber,
              queueDate: entry.transferredFrom.queueDate,
              doctorName: entry.transferredFrom.doctor.user.name,
            }
          : null,
        replacementEntry: entry.replacementEntry
          ? {
              id: entry.replacementEntry.id,
              tokenNumber: entry.replacementEntry.tokenNumber,
              queueDate: entry.replacementEntry.queueDate,
              doctorName: entry.replacementEntry.doctor.user.name,
            }
          : null,
      })),
    },
  })
}

export async function updatePatient(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const id = validatePatientId(request.params.id, response)
  if (!id) return

  const input = updatePatientSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid patient details.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  try {
    const patient = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.patient.findFirst({
        where: { id, clinicId },
        select: { id: true },
      })
      if (!existing) return { kind: 'not-found' as const }

      if (!await preferredDoctorExists(transaction, clinicId, input.data.preferredDoctorId)) {
        return { kind: 'invalid-doctor' as const }
      }
      if (
        input.data.phoneNumber !== undefined
        && await phoneExists(transaction, clinicId, input.data.phoneNumber, id)
      ) {
        return { kind: 'duplicate-phone' as const }
      }

      const updatedPatient = await transaction.patient.update({
        where: { id },
        data: {
          ...(input.data.fullName !== undefined ? { fullName: input.data.fullName } : {}),
          ...(input.data.phoneNumber !== undefined ? { phoneNumber: input.data.phoneNumber } : {}),
          ...(input.data.preferredDoctorId !== undefined ? { preferredDoctorId: input.data.preferredDoctorId } : {}),
        },
        select: patientSummarySelect,
      })
      return { kind: 'updated' as const, patient: updatedPatient }
    }, { isolationLevel: 'Serializable', maxWait: 10_000 })

    if (patient.kind === 'not-found') {
      response.status(404).json({ message: 'Patient not found.' })
      return
    }
    if (patient.kind === 'invalid-doctor') {
      response.status(400).json({ message: 'The preferred doctor does not belong to your clinic.' })
      return
    }
    if (patient.kind === 'duplicate-phone') {
      response.status(409).json({ message: 'A patient with this phone number already exists in your clinic.' })
      return
    }
    response.json({ patient: serializePatientSummary(patient.patient) })
  } catch (error) {
    if (isTransactionConflict(error)) {
      response.status(409).json({ message: 'A patient with this phone number already exists in your clinic.' })
      return
    }
    throw error
  }
}
