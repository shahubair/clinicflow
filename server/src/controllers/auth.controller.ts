import bcrypt from 'bcrypt'
import type { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { prisma } from '../db/prisma.js'
import { getJwtSecret } from '../auth/auth.middleware.js'

const registerSchema = z.object({
  clinicName: z.string().trim().min(1).max(120),
  clinicAddress: z.string().trim().min(1).max(300),
  clinicPhone: z.string().trim().min(1).max(32),
  adminName: z.string().trim().min(1).max(120),
  adminEmail: z.email().trim().transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(72).refine(
    (password) => Buffer.byteLength(password, 'utf8') <= 72,
    'Password must be no more than 72 bytes.',
  ),
}).strict()

const loginSchema = z.object({
  email: z.email().trim().transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(72),
}).strict()

export async function register(request: Request, response: Response): Promise<void> {
  const input = registerSchema.safeParse(request.body)

  if (!input.success) {
    response.status(400).json({
      message: 'Please provide valid clinic and administrator details.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const secret = getJwtSecret()
  const passwordHash = await bcrypt.hash(input.data.password, 12)
  const user = await prisma.$transaction(async (transaction) => {
    const clinic = await transaction.clinic.create({
      data: {
        name: input.data.clinicName,
        address: input.data.clinicAddress,
        phone: input.data.clinicPhone,
      },
    })

    return transaction.user.create({
      data: {
        clinicId: clinic.id,
        name: input.data.adminName,
        email: input.data.adminEmail,
        passwordHash,
        role: 'CLINIC_STAFF',
      },
      select: { id: true },
    })
  }, { maxWait: 10_000 })

  response.status(201).json({ token: jwt.sign({}, secret, { subject: user.id, expiresIn: '1h' }) })
}

export async function login(request: Request, response: Response): Promise<void> {
  const input = loginSchema.safeParse(request.body)

  if (!input.success) {
    response.status(400).json({
      message: 'Please provide a valid email and password.',
      errors: input.error.flatten().fieldErrors,
    })
    return
  }

  const secret = getJwtSecret()
  const candidates = await prisma.user.findMany({
    where: { email: input.data.email },
    select: { id: true, passwordHash: true },
  })

  const matches = []
  for (const candidate of candidates) {
    if (await bcrypt.compare(input.data.password, candidate.passwordHash)) {
      matches.push(candidate)
    }
  }

  if (matches.length !== 1) {
    response.status(401).json({ message: 'Email or password is incorrect.' })
    return
  }

  response.json({
    token: jwt.sign({}, secret, { subject: matches[0].id, expiresIn: '1h' }),
  })
}

export async function getCurrentUser(request: Request, response: Response): Promise<void> {
  const userId = request.authenticatedUserId
  if (!userId) {
    response.status(401).json({ message: 'Authentication is required.' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      clinic: {
        select: {
          id: true,
          name: true,
          address: true,
          phone: true,
          timezone: true,
        },
      },
    },
  })

  if (!user) {
    response.status(401).json({ message: 'Your session is invalid or has expired.' })
    return
  }

  response.json({ user })
}
