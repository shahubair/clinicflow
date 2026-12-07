import { prisma } from '../db/prisma.js'

async function checkDatabaseConnection(): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`
    console.log('Database connection successful.')
  } catch {
    console.error('Database connection failed. Check DATABASE_URL and Supabase connectivity.')
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

void checkDatabaseConnection()