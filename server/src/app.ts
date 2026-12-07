import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { createOriginPolicy } from './config/httpSecurity.js'
import authRouter from './routes/auth.routes.js'
import appointmentsRouter from './routes/appointments.routes.js'
import dashboardRouter from './routes/dashboard.routes.js'
import doctorsRouter from './routes/doctors.routes.js'
import healthRouter from './routes/health.routes.js'
import patientsRouter from './routes/patients.routes.js'
import queueRouter from './routes/queue.routes.js'

const app = express()
const originPolicy = createOriginPolicy()

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1)
}
app.use(helmet())
app.use((request, response, next) => {
  const origin = request.get('origin')
  if (origin && !originPolicy.isAllowed(origin)) {
    response.status(403).json({ message: 'This origin is not allowed.' })
    return
  }
  next()
})
app.use(cors({
  origin(origin, callback) {
    callback(null, originPolicy.isAllowed(origin) ? origin ?? false : false)
  },
}))
app.use(express.json({ limit: '100kb' }))
app.use('/api/auth', authRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api/appointments', appointmentsRouter)
app.use('/api/doctors', doctorsRouter)
app.use('/api/patients', patientsRouter)
app.use('/api/queue', queueRouter)
app.use('/health', healthRouter)
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  const status = (
    typeof error === 'object'
    && error !== null
    && 'status' in error
    && typeof error.status === 'number'
  )
    ? error.status
    : 500

  if (status >= 500) {
    const details = typeof error === 'object' && error !== null
      ? {
          name: 'name' in error && typeof error.name === 'string' ? error.name : undefined,
          code: 'code' in error && typeof error.code === 'string' ? error.code : undefined,
          meta: 'meta' in error && typeof error.meta === 'object' && error.meta !== null
            ? {
                operation: 'operation' in error.meta ? error.meta.operation : undefined,
                timeout: 'timeout' in error.meta ? error.meta.timeout : undefined,
                timeTaken: 'timeTaken' in error.meta ? error.meta.timeTaken : undefined,
              }
            : undefined,
        }
      : undefined
    console.error('Unhandled ClinicFlow API error', details)
    response.status(500).json({ message: 'An unexpected server error occurred.' })
    return
  }

  response.status(status).json({ message: 'The request could not be processed.' })
})

export default app