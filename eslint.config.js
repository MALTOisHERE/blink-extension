'use strict';

const js = require('@eslint/js');
const security = require('eslint-plugin-security');
const globals = require('globals');

module.exports = [
  {
    ignores: ['node_modules/**'],
  },
  {
    files: ['eslint.config.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
  },
  js.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, ...globals.webextensions },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['error', 'warn'] }],
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'always'],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'security/detect-object-injection': 'off',
      'security/detect-non-literal-fs-filename': 'off',
      'security/detect-unsafe-regex': 'off',
    },
  },
  {
    files: ['src/background.js'],
    languageOptions: {
      globals: { importScripts: 'readonly', blinkGetSettings: 'readonly', blinkCreateLink: 'readonly' },
    },
  },
  {
    files: ['src/content.js'],
    languageOptions: {
      globals: { blinkGetSettings: 'readonly' },
    },
  },
  {
    files: ['src/options.js'],
    languageOptions: {
      globals: { blinkGetSettings: 'readonly', blinkNormalizeServerUrl: 'readonly', BLINK_API_BASE: 'readonly' },
    },
  },
  {
    files: ['src/popup.js'],
    languageOptions: {
      globals: { blinkEncryptSecret: 'readonly', blinkGeneratePassword: 'readonly', blinkGetSettings: 'readonly', BLINK_API_BASE: 'readonly' },
    },
  },
  {
    files: ['src/crypto.js'],
    languageOptions: {
      globals: { BLINK_API_BASE: 'readonly', BLINK_MAX_SECRET_BYTES: 'readonly', BLINK_DEFAULT_TTL_HOURS: 'readonly' },
    },
  },
];
