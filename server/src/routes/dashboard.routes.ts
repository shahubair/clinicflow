import { Router } from 'express'
import { getDashboard } from '../controllers/dashboard.controller.js'
import { requireAuthentication } from '../auth/auth.middleware.js'

const dashboardRouter = Router()

dashboardRouter.use(requireAuthentication)
dashboardRouter.get('/', getDashboard)

export default dashboardRouter
