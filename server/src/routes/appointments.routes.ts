import { Router } from 'express'
import {
  checkInAppointment,
  createAppointment,
  getAppointment,
  listAppointments,
  updateAppointment,
} from '../controllers/appointments.controller.js'
import { requireAuthentication, requireClinicStaff } from '../auth/auth.middleware.js'

const appointmentsRouter = Router()

appointmentsRouter.use(requireAuthentication)
appointmentsRouter.get('/', listAppointments)
appointmentsRouter.get('/:id', getAppointment)
appointmentsRouter.post('/', requireClinicStaff, createAppointment)
appointmentsRouter.patch('/:id', requireClinicStaff, updateAppointment)
appointmentsRouter.post('/:id/check-in', requireClinicStaff, checkInAppointment)

export default appointmentsRouter
