import { Router } from 'express'
import {
  createDoctor,
  getDoctor,
  listDoctors,
  updateDoctor,
  updateDoctorAvailability,
} from '../controllers/doctors.controller.js'
import { requireAuthentication, requireClinicStaff } from '../auth/auth.middleware.js'

const doctorsRouter = Router()

doctorsRouter.use(requireAuthentication)
doctorsRouter.get('/', listDoctors)
doctorsRouter.use(requireClinicStaff)
doctorsRouter.post('/', createDoctor)
doctorsRouter.get('/:id', getDoctor)
doctorsRouter.patch('/:id/availability', updateDoctorAvailability)
doctorsRouter.patch('/:id', updateDoctor)

export default doctorsRouter
