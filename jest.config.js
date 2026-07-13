// Jest config for unit tests. Uses the jest-expo preset so RN / Expo modules
// transform correctly; moduleNameMapper mirrors the `@/*` alias from
// tsconfig.json so imports resolve the same way in tests as in app code.
module.exports = {
  preset: 'jest-expo',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  // Co-locate specs under __tests__/ at the repo root.
  testMatch: ['**/__tests__/**/*.test.ts?(x)'],
};
