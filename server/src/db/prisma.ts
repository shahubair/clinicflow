import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'
import { createDatabasePoolConfig } from './databaseConfig.js'

const adapter = new PrismaPg(createDatabasePoolConfig())

export const prisma = new PrismaClient({ adapter })