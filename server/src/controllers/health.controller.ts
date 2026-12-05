import type { Request, Response } from 'express'

export function getHealth(_request: Request, response: Response): void {
  response.json({
    success: true,
    message: 'ClinicFlow API is running',
  })
}