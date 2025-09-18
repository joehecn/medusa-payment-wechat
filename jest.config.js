const { loadEnv } = require('@medusajs/utils');

// 加载测试环境变量
loadEnv('test', process.cwd());

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/e2e-tests'],
  testMatch: [
    '**/__tests__/**/*.+(ts|tsx|js)', 
    '**/*.test.+(ts|tsx|js)',
    '<rootDir>/e2e-tests/**/*.+(ts|tsx|js)'
  ],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  transform: {
    '^.+\.(ts|tsx)$': ['ts-jest', {
      tsconfig: 'tsconfig.json'
    }],
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/index.ts',
    '!src/**/*.d.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  moduleDirectories: ['node_modules', 'src'],
  moduleNameMapper: {
    '^@medusajs/types/(.*)$': '@medusajs/types/dist/$1',
    '^@medusajs/utils/(.*)$': '@medusajs/utils/dist/$1'
  },
  testTimeout: 30000, // 设置全局默认测试超时时间
  maxWorkers: '50%', // 使用一半的CPU核心
};