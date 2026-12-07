import type { Request, Response } from 'express'
import { prisma } from '../db/prisma.js'

export function getHealth(_request: Request, response: Response): void {
  response.json({
    success: true,
    message: 'ClinicFlow API is running',
  })
}

export async function getReadiness(_request: Request, response: Response): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`
    response.json({ success: true })
  } catch {
    response.status(503).json({
      success: false,
      message: 'The database is not ready.',
    })
  }
}