const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', 'dist-artifact/*', 'reference/*', '.expo/*', 'public/*'] },
  { files: ['src/domain/**/*.ts'], rules: { 'import/namespace': 'off' } },
]);
