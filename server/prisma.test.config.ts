import { defineConfig } from 'prisma/config'
import { getSecureDedicatedTestDatabaseUrl } from './tests/testDatabase.js'

const testDatabaseUrl = getSecureDedicatedTestDatabaseUrl()

if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL must be configured before migrating the test database.')
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: testDatabaseUrl,
  },
})
