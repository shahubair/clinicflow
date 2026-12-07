import 'dotenv/config'
import { createServer } from 'node:http'
import app from './app.js'
import { getJwtSecret } from './auth/auth.middleware.js'
import { attachSocketServer } from './realtime/socketServer.js'

const port = Number(process.env.PORT) || 3000

getJwtSecret()

const httpServer = createServer(app)
attachSocketServer(httpServer)

httpServer.listen(port, () => {
  console.log(`ClinicFlow API listening on port ${port}`)
})