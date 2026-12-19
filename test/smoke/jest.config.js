// Smoke tests: run the built library (dist/index.js) against the live services.
// Run with `npm run smoke`. See test/smoke/README.md.
const path = require('path');

module.exports = {
    rootDir: path.resolve(__dirname, '../..'),
    testMatch: ['<rootDir>/test/smoke/**/*.smoke.test.js'],
    testEnvironment: '<rootDir>/test/smoke/environment.js',
    globalSetup: '<rootDir>/test/smoke/globalSetup.js',
    transform: {
        '^.+\\.jsx?$': 'babel-jest'
    },
    collectCoverage: false,
    // Replies go through SNS, SQS and Lambda, so allow for cold starts.
    testTimeout: 60000,
    // Each file is one browser; run them one at a time to keep load on the live services low.
    maxWorkers: 1
};
