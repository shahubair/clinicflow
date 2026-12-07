import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { prisma } from '../db/prisma.js'

type AuthenticatedUserContext = {
  id: string
  clinicId: string
  role: 'CLINIC_STAFF' | 'DOCTOR'
}

declare global {
  namespace Express {
    interface Request {
      authenticatedUserId?: string
      authenticatedUser?: AuthenticatedUserContext
    }
  }
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET

  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.')
  }

  return secret
}

export function verifyAuthToken(token: string): { subject: string; expiresAt: number } {
  const payload = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] })
  if (
    typeof payload === 'string'
    || typeof payload.sub !== 'string'
    || typeof payload.exp !== 'number'
    || !Number.isFinite(payload.exp)
  ) {
    throw new Error('Invalid authentication token.')
  }
  return { subject: payload.sub, expiresAt: payload.exp * 1000 }
}

export function requireAuthentication(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const authorization = request.get('authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]

  if (!token) {
    response.status(401).json({ message: 'Authentication is required.' })
    return
  }

  let subject: string
  try {
    subject = verifyAuthToken(token).subject
  } catch {
    response.status(401).json({ message: 'Your session is invalid or has expired.' })
    return
  }

  void prisma.user.findUnique({
    where: { id: subject },
    select: { id: true, clinicId: true, role: true },
  }).then((user) => {
    if (!user) {
      response.status(401).json({ message: 'Your session is invalid or has expired.' })
      return
    }

    request.authenticatedUserId = user.id
    request.authenticatedUser = user
    next()
  }).catch(next)
}

export function requireClinicStaff(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (request.authenticatedUser?.role !== 'CLINIC_STAFF') {
    response.status(403).json({ message: 'Clinic staff access is required.' })
    return
  }

  next()
}
