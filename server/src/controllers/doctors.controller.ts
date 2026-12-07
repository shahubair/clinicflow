import bcrypt from 'bcrypt'
import type { Request, Response } from 'express'
import { z } from 'zod'
import { prisma } from '../db/prisma.js'

const emailSchema = z.email().trim().transform((email) => email.toLowerCase())
const doctorIdSchema = z.uuid()

const createDoctorSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailSchema,
  password: z.string().min(8).max(72).refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Password must be no more than 72 bytes.',
  ),
  specialization: z.string().trim().max(120).nullable().optional(),
  consultationDurationMinutes: z.number().int().min(5).max(240).default(15),
}).strict()

const updateDoctorSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  email: emailSchema.optional(),
  specialization: z.string().trim().max(120).nullable().optional(),
  consultationDurationMinutes: z.number().int().min(5).max(240).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((data) => Object.keys(data).length > 0, 'At least one field must be provided.')

const availabilitySchema = z.object({
  isActive: z.boolean(),
}).strict()

const doctorSelect = {
  id: true,
  specialization: true,
  consultationDurationMinutes: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const

function getClinicId(request: Request, response: Response): string | null {
  const clinicId = request.authenticatedUser?.clinicId
  if (!clinicId) {
    response.status(401).json({ message: 'Authentication is required.' })
    return null
  }
  return clinicId
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && error.code === 'P2002'
}

function validateDoctorId(value: string | string[] | undefined, response: Response): string | null {
  if (typeof value !== 'string') {
    response.status(400).json({ message: 'A valid doctor ID is required.' })
    return null
  }

  const result = doctorIdSchema.safeParse(value)
  if (!result.success) {
    response.status(400).json({ message: 'A valid doctor ID is required.' })
    return null
  }
  return result.data
}

export async function listDoctors(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const doctors = await prisma.doctor.findMany({
    where: {
      clinicId,
      ...(request.authenticatedUser?.role === 'DOCTOR'
        ? { userId: request.authenticatedUser.id }
        : {}),
    },
    select: doctorSelect,
    orderBy: { user: { name: 'asc' } },
  })

  response.json({ doctors })
}

export async function createDoctor(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const input = createDoctorSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid doctor details.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const passwordHash = await bcrypt.hash(input.data.password, 12)

  try {
    const doctor = await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          clinicId,
          name: input.data.name,
          email: input.data.email,
          passwordHash,
          role: 'DOCTOR',
        },
        select: { id: true },
      })

      return transaction.doctor.create({
        data: {
          clinicId,
          userId: user.id,
          specialization: input.data.specialization ?? null,
          consultationDurationMinutes: input.data.consultationDurationMinutes,
        },
        select: doctorSelect,
      })
    }, { maxWait: 10_000 })

    response.status(201).json({ doctor })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      response.status(409).json({ message: 'A user with this email already exists in your clinic.' })
      return
    }
    throw error
  }
}

export async function getDoctor(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const id = validateDoctorId(request.params.id, response)
  if (!id) return

  const doctor = await prisma.doctor.findFirst({
    where: { id, clinicId },
    select: doctorSelect,
  })
  if (!doctor) {
    response.status(404).json({ message: 'Doctor not found.' })
    return
  }

  response.json({ doctor })
}

export async function updateDoctor(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const id = validateDoctorId(request.params.id, response)
  if (!id) return

  const input = updateDoctorSchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid doctor details.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const existingDoctor = await prisma.doctor.findFirst({
    where: { id, clinicId },
    select: { id: true, userId: true },
  })
  if (!existingDoctor) {
    response.status(404).json({ message: 'Doctor not found.' })
    return
  }

  const { name, email, specialization, consultationDurationMinutes, isActive } = input.data
  try {
    const doctor = await prisma.$transaction(async (transaction) => {
      if (name !== undefined || email !== undefined) {
        await transaction.user.update({
          where: { id: existingDoctor.userId, clinicId },
          data: { ...(name !== undefined ? { name } : {}), ...(email !== undefined ? { email } : {}) },
        })
      }

      await transaction.doctor.update({
        where: { id_clinicId: { id, clinicId } },
        data: {
          ...(specialization !== undefined ? { specialization } : {}),
          ...(consultationDurationMinutes !== undefined ? { consultationDurationMinutes } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
      })

      return transaction.doctor.findFirst({
        where: { id, clinicId },
        select: doctorSelect,
      })
    }, { maxWait: 10_000 })

    if (!doctor) {
      response.status(404).json({ message: 'Doctor not found.' })
      return
    }
    response.json({ doctor })
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      response.status(409).json({ message: 'A user with this email already exists in your clinic.' })
      return
    }
    throw error
  }
}

export async function updateDoctorAvailability(request: Request, response: Response): Promise<void> {
  const clinicId = getClinicId(request, response)
  if (!clinicId) return

  const id = validateDoctorId(request.params.id, response)
  if (!id) return

  const input = availabilitySchema.safeParse(request.body)
  if (!input.success) {
    response.status(400).json({
      message: 'Please provide a valid availability value.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const doctor = await prisma.doctor.updateMany({
    where: { id, clinicId },
    data: { isActive: input.data.isActive },
  })
  if (doctor.count === 0) {
    response.status(404).json({ message: 'Doctor not found.' })
    return
  }

  const updatedDoctor = await prisma.doctor.findFirst({
    where: { id, clinicId },
    select: doctorSelect,
  })
  response.json({ doctor: updatedDoctor })
}
