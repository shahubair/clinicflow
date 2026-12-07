import { randomUUID } from 'node:crypto'
import { createServer, type Server as HttpServer } from 'node:http'
import type { Express } from 'express'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { io as createSocketClient, type Socket } from 'socket.io-client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getDedicatedTestDatabaseUrl } from './testDatabase.js'
import { attachSocketServer, closeSocketServer } from '../src/realtime/socketServer.js'

const integrationEnabled = Boolean(getDedicatedTestDatabaseUrl())
const integration = describe.skipIf(!integrationEnabled)

interface Session {
  token: string
  clinicId: string
  userId: string
}

interface TestDoctor {
  id: string
  user: { id: string; name: string; email: string }
}

interface TestPatient {
  id: string
  fullName: string
  phoneNumber: string
}

let app: Express
let httpServer: HttpServer
let socketUrl: string
let prisma: typeof import('../src/db/prisma.js').prisma
let staffA: Session
let staffB: Session
let doctorSession: Session
let doctorA: TestDoctor
let doctorA2: TestDoctor
let doctorB: TestDoctor
let patientA: TestPatient
let patientB: TestPatient
let appointmentId: string
let appointmentQueueEntryId: string
let walkInQueueEntryId: string
const testRun = randomUUID()
const password = `Test-${randomUUID()}-only`

async function createClinic(name: string): Promise<Session> {
  const email = `staff-${name}-${testRun}@clinicflow.test`
  const registration = await request(app)
    .post('/api/auth/register')
    .send({
      clinicName: `ClinicFlow test ${name} ${testRun}`,
      clinicAddress: 'Isolated automated test address',
      clinicPhone: '5550100100',
      adminName: `Test staff ${name}`,
      adminEmail: email,
      password,
    })
  expect(registration.status).toBe(201)
  const token = registration.body.token as string
  const payload = jwt.decode(token)
  if (!payload || typeof payload === 'string' || typeof payload.sub !== 'string') {
    throw new Error('Registration did not return a valid test session.')
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, clinicId: true },
  })
  if (!user) throw new Error('Test registration did not persist its staff account.')
  return { token, clinicId: user.clinicId, userId: user.id }
}

async function createDoctor(session: Session, label: string): Promise<TestDoctor> {
  const response = await request(app)
    .post('/api/doctors')
    .set('Authorization', `Bearer ${session.token}`)
    .send({
      name: `Doctor ${label}`,
      email: `doctor-${label}-${testRun}@clinicflow.test`,
      password,
      specialization: 'General practice',
      consultationDurationMinutes: 15,
    })
  expect(response.status).toBe(201)
  expect(response.body.doctor).not.toHaveProperty('user.passwordHash')
  return response.body.doctor as TestDoctor
}

async function createPatient(session: Session, name: string, phoneNumber: string, preferredDoctorId?: string): Promise<TestPatient> {
  const response = await request(app)
    .post('/api/patients')
    .set('Authorization', `Bearer ${session.token}`)
    .send({ fullName: name, phoneNumber, ...(preferredDoctorId ? { preferredDoctorId } : {}) })
  expect(response.status).toBe(201)
  return response.body.patient as TestPatient
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` }
}

function phoneNumber(): string {
  return `+1${String(Math.floor(Math.random() * 1_000_000_000)).padStart(9, '0')}`
}

function connectSocket(token: string): Promise<Socket> {
  const socket = createSocketClient(socketUrl, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
    timeout: 5000,
  })
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket))
    socket.once('connect_error', (error) => {
      socket.disconnect()
      reject(error)
    })
  })
}

function rejectedSocket(token?: string): Promise<string | undefined> {
  const socket = createSocketClient(socketUrl, {
    auth: token ? { token } : {},
    transports: ['websocket'],
    reconnection: false,
    timeout: 5000,
  })
  return new Promise((resolve, reject) => {
    socket.once('connect_error', (error) => {
      const data = error.data
      const code = typeof data === 'object' && data !== null && 'code' in data
        ? String(data.code)
        : undefined
      socket.disconnect()
      resolve(code)
    })
    socket.once('connect', () => {
      socket.disconnect()
      reject(new Error('Socket unexpectedly authenticated.'))
    })
  })
}

integration('API integration against a dedicated PostgreSQL database', () => {
  beforeAll(async () => {
    const [{ default: expressApp }, database] = await Promise.all([
      import('../src/app.js'),
      import('../src/db/prisma.js'),
    ])
    app = expressApp
    prisma = database.prisma
    await prisma.$connect()
    httpServer = createServer(app)
    attachSocketServer(httpServer)
    await new Promise<void>((resolve, reject) => {
      httpServer.once('error', reject)
      httpServer.listen(0, '127.0.0.1', resolve)
    })
    const address = httpServer.address()
    if (!address || typeof address === 'string') throw new Error('Socket test server did not start.')
    socketUrl = `http://127.0.0.1:${address.port}`

    staffA = await createClinic('A')
    staffB = await createClinic('B')
    doctorA = await createDoctor(staffA, 'a-one')
    doctorA2 = await createDoctor(staffA, 'a-two')
    doctorB = await createDoctor(staffB, 'b-one')
    patientA = await createPatient(staffA, 'Clinic A Patient', phoneNumber(), doctorA.id)
    patientB = await createPatient(staffB, 'Clinic B Patient', phoneNumber(), doctorB.id)

    const doctorLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: doctorA.user.email, password })
    expect(doctorLogin.status).toBe(200)
    const doctorUser = await prisma.user.findUnique({
      where: { id: doctorA.user.id },
      select: { id: true, clinicId: true },
    })
    if (!doctorUser) throw new Error('Test doctor account was not persisted.')
    doctorSession = {
      token: doctorLogin.body.token as string,
      clinicId: doctorUser.clinicId,
      userId: doctorUser.id,
    }
  })

  afterAll(async () => {
    await closeSocketServer()
    if (prisma) await prisma.$disconnect()
  })

  it('authenticates staff and doctors, rejects invalid credentials, and protects private routes', async () => {
    const invalidLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: `staff-A-${testRun}@clinicflow.test`, password: 'wrong-password' })
    const currentUser = await request(app).get('/api/auth/me').set(auth(staffA.token))
    const unauthenticated = await request(app).get('/api/patients')
    const doctorWrite = await request(app)
      .post('/api/doctors')
      .set(auth(doctorSession.token))
      .send({ name: 'Forbidden', email: `forbidden-${testRun}@clinicflow.test`, password })

    expect(invalidLogin.status).toBe(401)
    expect(currentUser.status).toBe(200)
    expect(currentUser.body.user.role).toBe('CLINIC_STAFF')
    expect(currentUser.body.user.clinic.id).toBe(staffA.clinicId)
    expect(currentUser.body.user).not.toHaveProperty('passwordHash')
    expect(unauthenticated.status).toBe(401)
    expect(doctorWrite.status).toBe(403)
  })

  it('supports clinic-scoped doctor CRUD, availability, duplicate rejection, and password exclusion', async () => {
    const list = await request(app).get('/api/doctors').set(auth(staffA.token))
    const foreignRead = await request(app).get(`/api/doctors/${doctorB.id}`).set(auth(staffA.token))
    const update = await request(app)
      .patch(`/api/doctors/${doctorA.id}`)
      .set(auth(staffA.token))
      .send({ name: 'Updated Clinic A Doctor', consultationDurationMinutes: 20 })
    const availability = await request(app)
      .patch(`/api/doctors/${doctorA.id}/availability`)
      .set(auth(staffA.token))
      .send({ isActive: false })
    const restoredAvailability = await request(app)
      .patch(`/api/doctors/${doctorA.id}/availability`)
      .set(auth(staffA.token))
      .send({ isActive: true })
    const duplicateEmail = await request(app)
      .post('/api/doctors')
      .set(auth(staffA.token))
      .send({
        name: 'Duplicate Doctor',
        email: doctorA.user.email,
        password,
      })

    expect(list.status).toBe(200)
    expect(list.body.doctors.map((item: TestDoctor) => item.id)).toContain(doctorA.id)
    expect(list.body.doctors.map((item: TestDoctor) => item.id)).not.toContain(doctorB.id)
    expect(foreignRead.status).toBe(404)
    expect(update.status).toBe(200)
    expect(update.body.doctor.user.name).toBe('Updated Clinic A Doctor')
    expect(availability.status).toBe(200)
    expect(availability.body.doctor.isActive).toBe(false)
    expect(restoredAvailability.status).toBe(200)
    expect(restoredAvailability.body.doctor.isActive).toBe(true)
    expect(duplicateEmail.status).toBe(409)
    expect(JSON.stringify(list.body)).not.toContain('passwordHash')
  })

  it('supports patient CRUD and search while rejecting duplicate phones and cross-clinic access', async () => {
    const duplicate = await request(app)
      .post('/api/patients')
      .set(auth(staffA.token))
      .send({ fullName: 'Duplicate Patient', phoneNumber: patientA.phoneNumber })
    const search = await request(app)
      .get('/api/patients')
      .query({ search: patientA.fullName })
      .set(auth(staffA.token))
    const foreignRead = await request(app)
      .get(`/api/patients/${patientB.id}`)
      .set(auth(staffA.token))
    const update = await request(app)
      .patch(`/api/patients/${patientA.id}`)
      .set(auth(staffA.token))
      .send({ fullName: 'Updated Clinic A Patient' })
    const clinicOverride = await request(app)
      .post('/api/patients')
      .set(auth(staffA.token))
      .send({ fullName: 'Invalid Scope', phoneNumber: phoneNumber(), clinicId: staffB.clinicId })

    expect(duplicate.status).toBe(409)
    expect(search.status).toBe(200)
    expect(search.body.patients).toHaveLength(1)
    expect(search.body.patients[0].id).toBe(patientA.id)
    expect(foreignRead.status).toBe(404)
    expect(update.status).toBe(200)
    expect(update.body.patient.fullName).toBe('Updated Clinic A Patient')
    expect(clinicOverride.status).toBe(400)
  })

  it('books appointments without queue entries and checks in once under concurrent requests', async () => {
    const invalidPatient = await request(app)
      .post('/api/appointments')
      .set(auth(staffA.token))
      .send({
        patientId: patientB.id,
        doctorId: doctorA.id,
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      })
    const created = await request(app)
      .post('/api/appointments')
      .set(auth(staffA.token))
      .send({
        patientId: patientA.id,
        doctorId: doctorA.id,
        scheduledAt: new Date(Date.now() + 60_000).toISOString(),
      })
    expect(invalidPatient.status).toBe(400)
    expect(created.status).toBe(201)
    appointmentId = created.body.appointment.id as string
    expect(created.body.appointment.status).toBe('SCHEDULED')

    const beforeCheckIn = await prisma.queueEntry.count({
      where: { clinicId: staffA.clinicId, appointmentId },
    })
    const attempts = await Promise.all(Array.from({ length: 5 }, () =>
      request(app).post(`/api/appointments/${appointmentId}/check-in`).set(auth(staffA.token)),
    ))
    const createdEntries = await prisma.queueEntry.findMany({
      where: { clinicId: staffA.clinicId, appointmentId },
      select: { id: true },
    })
    const createdEvents = await prisma.queueEvent.count({
      where: {
        clinicId: staffA.clinicId,
        queueEntry: { appointmentId },
        eventType: 'CREATED',
      },
    })
    const details = await request(app)
      .get(`/api/appointments/${appointmentId}`)
      .set(auth(staffA.token))

    expect(beforeCheckIn).toBe(0)
    expect(attempts.every((item) => [200, 201, 409].includes(item.status))).toBe(true)
    expect(attempts.some((item) => [200, 201].includes(item.status))).toBe(true)
    expect(createdEntries).toHaveLength(1)
    expect(createdEvents).toBe(1)
    expect(details.status).toBe(200)
    expect(details.body.appointment.queueEntries).toHaveLength(1)
    appointmentQueueEntryId = createdEntries[0].id
  })

  it('reuses walk-in patients, allocates distinct tokens, and enforces priority permissions', async () => {
    const reused = await request(app)
      .post('/api/queue/walk-ins')
      .set(auth(staffA.token))
      .send({
        fullName: 'Clinic A Patient Updated',
        phoneNumber: patientA.phoneNumber.replace(/(\d{3})$/, ' $1'),
        doctorId: doctorA.id,
        priority: 'FOLLOW_UP',
      })
    const nextWalkIn = await request(app)
      .post('/api/queue/walk-ins')
      .set(auth(staffA.token))
      .send({
        fullName: 'Another Clinic A Walk-in',
        phoneNumber: phoneNumber(),
        doctorId: doctorA.id,
      })
    expect(reused.status).toBe(201)
    expect(reused.body.reusedPatient).toBe(true)
    expect(reused.body.patient.id).toBe(patientA.id)
    expect(nextWalkIn.status).toBe(201)
    expect(nextWalkIn.body.queueEntry.tokenNumber).toBeGreaterThan(reused.body.queueEntry.tokenNumber)
    walkInQueueEntryId = nextWalkIn.body.queueEntry.id as string

    const doctorPriorityChange = await request(app)
      .patch(`/api/queue/${walkInQueueEntryId}/priority`)
      .set(auth(doctorSession.token))
      .send({ priority: 'PRIORITY' })
    const staffPriorityChange = await request(app)
      .patch(`/api/queue/${walkInQueueEntryId}/priority`)
      .set(auth(staffA.token))
      .send({ priority: 'PRIORITY' })
    const priorityEvent = await prisma.queueEvent.findFirst({
      where: { clinicId: staffA.clinicId, queueEntryId: walkInQueueEntryId, eventType: 'PRIORITY_CHANGED' },
      select: { fromPriority: true, toPriority: true, actorUserId: true },
    })

    expect(doctorPriorityChange.status).toBe(403)
    expect(staffPriorityChange.status).toBe(200)
    expect(priorityEvent).toEqual({ fromPriority: 'NORMAL', toPriority: 'PRIORITY', actorUserId: staffA.userId })
  })

  it('enforces queue transitions and transfers with linked history and transactional audit events', async () => {
    const invalidTransition = await request(app)
      .patch(`/api/queue/${walkInQueueEntryId}/status`)
      .set(auth(staffA.token))
      .send({ status: 'COMPLETED' })
    const start = await request(app)
      .patch(`/api/queue/${walkInQueueEntryId}/status`)
      .set(auth(staffA.token))
      .send({ status: 'IN_PROGRESS' })
    const complete = await request(app)
      .patch(`/api/queue/${walkInQueueEntryId}/status`)
      .set(auth(staffA.token))
      .send({ status: 'COMPLETED' })
    const transfer = await request(app)
      .post(`/api/queue/${appointmentQueueEntryId}/transfer`)
      .set(auth(staffA.token))
      .send({ destinationDoctorId: doctorA2.id })

    expect(invalidTransition.status).toBe(409)
    expect(start.status).toBe(200)
    expect(complete.status).toBe(200)
    expect(transfer.status).toBe(201)

    const [original, replacement, events, history] = await Promise.all([
      prisma.queueEntry.findFirst({
        where: { id: appointmentQueueEntryId, clinicId: staffA.clinicId },
        select: { status: true, replacementEntryId: true, appointmentId: true },
      }),
      prisma.queueEntry.findFirst({
        where: { id: transfer.body.replacement.id, clinicId: staffA.clinicId },
        select: { id: true, doctorId: true, patientId: true, appointmentId: true },
      }),
      prisma.queueEvent.findMany({
        where: { clinicId: staffA.clinicId, queueEntryId: walkInQueueEntryId, eventType: 'STATUS_CHANGED' },
        select: { eventType: true, fromStatus: true, toStatus: true },
        orderBy: { occurredAt: 'asc' },
      }),
      request(app)
        .get(`/api/queue/${appointmentQueueEntryId}/history`)
        .set(auth(staffA.token)),
    ])

    expect(original?.status).toBe('TRANSFERRED')
    expect(original?.replacementEntryId).toBe(replacement?.id)
    expect(replacement?.doctorId).toBe(doctorA2.id)
    expect(replacement?.patientId).toBe(patientA.id)
    expect(replacement?.appointmentId).toBe(appointmentId)
    expect(events.map((event) => event.toStatus)).toEqual(['IN_PROGRESS', 'COMPLETED'])
    expect(history.status).toBe(200)
    expect(history.body.entry.events.some((event: { eventType: string }) => event.eventType === 'TRANSFERRED')).toBe(true)
    expect(transfer.body.original.id).toBe(appointmentQueueEntryId)
  })

  it('authenticates sockets, isolates authorized rooms, and emits minimal queue invalidations after commits', async () => {
    const invalidDoctorUser = await prisma.user.create({
      data: {
        clinicId: staffA.clinicId,
        name: 'Unlinked test doctor',
        email: `unlinked-${testRun}@clinicflow.test`,
        passwordHash: 'not-used-for-login',
        role: 'DOCTOR',
      },
      select: { id: true },
    })
    const secret = process.env.JWT_SECRET
    if (!secret) throw new Error('The isolated socket test JWT secret is missing.')
    const expiredToken = jwt.sign({}, secret, { subject: staffA.userId, expiresIn: -1 })
    const nonExpiringToken = jwt.sign({}, secret, { subject: staffA.userId })
    const deletedUserToken = jwt.sign({}, secret, { subject: randomUUID(), expiresIn: '5m' })
    const invalidDoctorToken = jwt.sign({}, secret, { subject: invalidDoctorUser.id, expiresIn: '5m' })

    await expect(rejectedSocket()).resolves.toBe('SESSION_INVALID')
    await expect(rejectedSocket('not-a-jwt')).resolves.toBe('SESSION_INVALID')
    await expect(rejectedSocket(expiredToken)).resolves.toBe('SESSION_INVALID')
    await expect(rejectedSocket(nonExpiringToken)).resolves.toBe('SESSION_INVALID')
    await expect(rejectedSocket(deletedUserToken)).resolves.toBe('SESSION_INVALID')
    await expect(rejectedSocket(invalidDoctorToken)).resolves.toBe('SESSION_INVALID')

    const [staffSocket, foreignStaffSocket, doctorSocket, destinationDoctorSocket, foreignDoctorSocket] =
      await Promise.all([
        connectSocket(staffA.token),
        connectSocket(staffB.token),
        connectSocket(doctorSession.token),
        connectSocket((await request(app)
          .post('/api/auth/login')
          .send({ email: doctorA2.user.email, password })).body.token as string),
        connectSocket((await request(app)
          .post('/api/auth/login')
          .send({ email: doctorB.user.email, password })).body.token as string),
      ])
    const sockets = [staffSocket, foreignStaffSocket, doctorSocket, destinationDoctorSocket, foreignDoctorSocket]
    const received = sockets.map(() => [] as { category: string; doctorIds: string[]; keys: string[] }[])
    sockets.forEach((socket, index) => {
      socket.on('queue:changed', (payload: unknown) => {
        if (typeof payload !== 'object' || payload === null) return
        const event = payload as { category?: unknown; doctorIds?: unknown }
        received[index].push({
          category: typeof event.category === 'string' ? event.category : '',
          doctorIds: Array.isArray(event.doctorIds) ? event.doctorIds.filter((id): id is string => typeof id === 'string') : [],
          keys: Object.keys(payload),
        })
      })
    })

    const waitForEvent = async (socketIndex: number, previousCount: number) => {
      for (let attempt = 0; attempt < 50 && received[socketIndex].length <= previousCount; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
      expect(received[socketIndex]).toHaveLength(previousCount + 1)
      const event = received[socketIndex][previousCount]
      expect(event.keys.sort()).toEqual(['category', 'doctorIds'])
      expect(JSON.stringify(event)).not.toContain('patient')
      return event
    }
    const sendAndCheck = async <T extends { status: number }>(
      operation: () => Promise<T>,
      category: string,
      doctorIds: string[],
      expectedSocketIndexes: number[],
    ): Promise<T> => {
      const previousCounts = received.map((events) => events.length)
      const response = await operation()
      expect([200, 201]).toContain(response.status)
      for (const index of expectedSocketIndexes) {
        const event = await waitForEvent(index, previousCounts[index])
        expect(event.category).toBe(category)
        expect(event.doctorIds).toEqual(doctorIds)
      }
      await new Promise((resolve) => setTimeout(resolve, 30))
      for (const index of sockets.map((_socket, current) => current)) {
        if (!expectedSocketIndexes.includes(index)) {
          expect(received[index]).toHaveLength(previousCounts[index])
        }
      }
      return response
    }

    const appointment = await request(app)
      .post('/api/appointments')
      .set(auth(staffA.token))
      .send({
        patientId: patientA.id,
        doctorId: doctorA.id,
        scheduledAt: new Date(Date.now() + 120_000).toISOString(),
      })
    expect(appointment.status).toBe(201)
    await sendAndCheck(
      () => request(app).post(`/api/appointments/${appointment.body.appointment.id}/check-in`).set(auth(staffA.token)),
      'CREATED',
      [doctorA.id],
      [0, 2],
    )
    const appointmentEntry = await prisma.queueEntry.findFirst({
      where: { clinicId: staffA.clinicId, appointmentId: appointment.body.appointment.id },
      select: { id: true },
    })
    expect(appointmentEntry).not.toBeNull()
    expect(await prisma.queueEvent.count({
      where: { clinicId: staffA.clinicId, queueEntryId: appointmentEntry!.id, eventType: 'CREATED' },
    })).toBe(1)

    const walkIn = await sendAndCheck(
      () => request(app)
        .post('/api/queue/walk-ins')
        .set(auth(staffA.token))
        .send({ fullName: 'Socket Walk-in', phoneNumber: phoneNumber(), doctorId: doctorA.id }),
      'CREATED',
      [doctorA.id],
      [0, 2],
    )
    const walkInId = walkIn.body.queueEntry.id as string

    const failedStatus = await request(app)
      .patch(`/api/queue/${walkInId}/status`)
      .set(auth(staffA.token))
      .send({ status: 'COMPLETED' })
    expect(failedStatus.status).toBe(409)
    await new Promise((resolve) => setTimeout(resolve, 40))
    expect(received.every((events, index) => events.length === (index === 0 || index === 2 ? 2 : 0))).toBe(true)

    await sendAndCheck(
      () => request(app)
        .patch(`/api/queue/${walkInId}/status`)
        .set(auth(staffA.token))
        .send({ status: 'IN_PROGRESS' }),
      'STATUS_CHANGED',
      [doctorA.id],
      [0, 2],
    )

    const priorityWalkIn = await sendAndCheck(
      () => request(app)
        .post('/api/queue/walk-ins')
        .set(auth(staffA.token))
        .send({ fullName: 'Socket Priority', phoneNumber: phoneNumber(), doctorId: doctorA.id }),
      'CREATED',
      [doctorA.id],
      [0, 2],
    )
    await sendAndCheck(
      () => request(app)
        .patch(`/api/queue/${priorityWalkIn.body.queueEntry.id}/priority`)
        .set(auth(staffA.token))
        .send({ priority: 'PRIORITY' }),
      'PRIORITY_CHANGED',
      [doctorA.id],
      [0, 2],
    )

    const transferWalkIn = await sendAndCheck(
      () => request(app)
        .post('/api/queue/walk-ins')
        .set(auth(staffA.token))
        .send({ fullName: 'Socket Transfer', phoneNumber: phoneNumber(), doctorId: doctorA.id }),
      'CREATED',
      [doctorA.id],
      [0, 2],
    )
    await sendAndCheck(
      () => request(app)
        .post(`/api/queue/${transferWalkIn.body.queueEntry.id}/transfer`)
        .set(auth(staffA.token))
        .send({ destinationDoctorId: doctorA2.id }),
      'TRANSFERRED',
      [doctorA.id, doctorA2.id],
      [0, 2, 3],
    )

    for (const socket of sockets) socket.disconnect()
  })
})
