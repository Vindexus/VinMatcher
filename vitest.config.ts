import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Dogfood: register toVinMatch exactly the way users will.
    setupFiles: ['./src/setup.ts'],
  },
})
