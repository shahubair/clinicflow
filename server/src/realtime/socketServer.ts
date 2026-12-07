import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { verifyAuthToken } from '../auth/auth.middleware.js'
import { createOriginPolicy } from '../config/httpSecurity.js'
import { prisma } from '../db/prisma.js'
import { guardSocketSession } from './sessionGuard.js'

export type QueueChangeCategory = 'CREATED' | 'STATUS_CHANGED' | 'PRIORITY_CHANGED' | 'TRANSFERRED'

interface QueueChange {
  clinicId: string
  doctorIds: string[]
  category: QueueChangeCategory
}

interface SocketUser {
  id: string
  clinicId: string
  role: 'CLINIC_STAFF' | 'DOCTOR'
  doctorId?: string
}

let socketServer: Server | null = null

function sessionError(code: 'SESSION_INVALID' | 'AUTH_UNAVAILABLE') {
  return Object.assign(new Error('Socket authentication failed.'), { data: { code } })
}

export function attachSocketServer(httpServer: HttpServer): Server {
  if (socketServer) throw new Error('Socket.IO has already been attached.')

  const originPolicy = createOriginPolicy()
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        callback(null, originPolicy.isAllowed(origin) ? origin ?? false : false)
      },
    },
    allowRequest(request, callback) {
      callback(null, originPolicy.isAllowed(request.headers.origin))
    },
  })

  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token
    if (typeof token !== 'string' || !token) {
      next(sessionError('SESSION_INVALID'))
      return
    }

    let subject: string
    let expiresAt: number
    try {
      ({ subject, expiresAt } = verifyAuthToken(token))
    } catch {
      next(sessionError('SESSION_INVALID'))
      return
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: subject },
        select: { id: true, clinicId: true, role: true },
      })
      if (!user || (user.role !== 'CLINIC_STAFF' && user.role !== 'DOCTOR')) {
        next(sessionError('SESSION_INVALID'))
        return
      }

      const socketUser: SocketUser = {
        id: user.id,
        clinicId: user.clinicId,
        role: user.role,
      }
      if (user.role === 'DOCTOR') {
        const doctor = await prisma.doctor.findFirst({
          where: { userId: user.id, clinicId: user.clinicId },
          select: { id: true },
        })
        if (!doctor) {
          next(sessionError('SESSION_INVALID'))
          return
        }
        socketUser.doctorId = doctor.id
        await socket.join(`clinic:${user.clinicId}:doctor:${doctor.id}`)
      } else {
        await socket.join(`clinic:${user.clinicId}`)
      }

      socket.data.user = socketUser
      socket.data.expiresAt = expiresAt
      next()
    } catch {
      next(sessionError('AUTH_UNAVAILABLE'))
    }
  })

  socketServer = io
  io.on('connection', (socket) => {
    const user = socket.data.user as SocketUser
    const expiresAt = socket.data.expiresAt as number
    const isSessionValid = async () => {
      const currentUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, clinicId: true, role: true },
      })
      if (
        !currentUser
        || currentUser.clinicId !== user.clinicId
        || currentUser.role !== user.role
      ) {
        return false
      }
      if (user.role === 'DOCTOR') {
        const doctor = await prisma.doctor.findFirst({
          where: { userId: user.id, clinicId: user.clinicId },
          select: { id: true },
        })
        return doctor?.id === user.doctorId
      }
      return true
    }
    guardSocketSession(socket, expiresAt, isSessionValid)
  })
  io.on('close', () => {
    if (socketServer === io) socketServer = null
  })
  return io
}

export async function closeSocketServer(): Promise<void> {
  const io = socketServer
  if (!io) return
  socketServer = null
  await new Promise<void>((resolve) => io.close(() => resolve()))
}

export function emitQueueChanged(change: QueueChange): void {
  if (!socketServer || change.doctorIds.length === 0) return

  const rooms = [
    `clinic:${change.clinicId}`,
    ...new Set(change.doctorIds.map((doctorId) => `clinic:${change.clinicId}:doctor:${doctorId}`)),
  ]
  socketServer.to(rooms).emit('queue:changed', {
    category: change.category,
    doctorIds: [...new Set(change.doctorIds)],
  })
}
