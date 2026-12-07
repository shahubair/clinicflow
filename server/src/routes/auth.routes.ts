import { Router } from 'express'
import { getCurrentUser, login, register } from '../controllers/auth.controller.js'
import { requireAuthentication } from '../auth/auth.middleware.js'
import { createAuthRateLimiters } from '../auth/authRateLimit.js'

const authRouter = Router()
const authRateLimiters = createAuthRateLimiters()

authRouter.post('/register', authRateLimiters.registration, register)
authRouter.post('/login', authRateLimiters.login, login)
authRouter.get('/me', requireAuthentication, getCurrentUser)

export default authRouter
