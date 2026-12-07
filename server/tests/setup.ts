import 'dotenv/config'
import { getSecureDedicatedTestDatabaseUrl } from './testDatabase.js'

const testDatabaseUrl = getSecureDedicatedTestDatabaseUrl()
if (testDatabaseUrl) {
  process.env.DATABASE_URL = testDatabaseUrl
  process.env.JWT_SECRET = 'clinicflow-vitest-only-secret-not-for-production'
}
