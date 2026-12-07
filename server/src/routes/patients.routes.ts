import { Router } from 'express'
import {
  createPatient,
  getPatient,
  listPatients,
  updatePatient,
} from '../controllers/patients.controller.js'
import { requireAuthentication, requireClinicStaff } from '../auth/auth.middleware.js'

const patientsRouter = Router()

patientsRouter.use(requireAuthentication)
patientsRouter.get('/', listPatients)
patientsRouter.get('/:id', getPatient)
patientsRouter.post('/', requireClinicStaff, createPatient)
patientsRouter.patch('/:id', requireClinicStaff, updatePatient)

export default patientsRouter
