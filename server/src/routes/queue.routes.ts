import { Router } from 'express'
import {
  getQueueHistory,
  listQueue,
  registerWalkIn,
  transferQueueEntry,
  updateQueuePriority,
  updateQueueStatus,
} from '../controllers/queue.controller.js'
import { requireAuthentication } from '../auth/auth.middleware.js'

const queueRouter = Router()

queueRouter.use(requireAuthentication)
queueRouter.get('/', listQueue)
queueRouter.post('/walk-ins', registerWalkIn)
queueRouter.patch('/:id/status', updateQueueStatus)
queueRouter.patch('/:id/priority', updateQueuePriority)
queueRouter.post('/:id/transfer', transferQueueEntry)
queueRouter.get('/:id/history', getQueueHistory)

export default queueRouter
