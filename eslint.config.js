// ESLint flat config. Uses Expo's shared config (eslint-config-expo), which
// bundles the React / React Native / TypeScript rules matched to this SDK.
// Run with `npm run lint`; the Stop hook (scripts/check.sh) also runs it.
const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    // Deno edge functions have their own toolchain; the SQL/migrations and
    // build output aren't ours to lint.
    ignores: ['dist/*', 'supabase/functions/*', 'node_modules/*'],
  },
  {
    // Node build scripts (run with `node scripts/*.js`), not app code — give
    // them the Node globals the Expo/RN config otherwise omits.
    files: ['scripts/**/*.js'],
    languageOptions: {
      globals: { Buffer: 'readonly', __dirname: 'readonly' },
    },
  },
];
