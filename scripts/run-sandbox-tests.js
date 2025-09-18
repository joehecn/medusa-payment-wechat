#!/usr/bin/env node

/**
 * 沙盒环境测试脚本
 * 
 * 此脚本用于在沙盒环境中运行完整的E2E测试
 */

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// 进入项目目录
const projectDir = path.join(__dirname, '..');
process.chdir(projectDir);

console.log('Running Sandbox Tests...');

try {
  // 检查是否已经设置E2E环境
  const e2eEnvPath = path.join(projectDir, 'e2e-test-env', 'medusa-e2e-test');
  if (!fs.existsSync(e2eEnvPath)) {
    console.log('E2E test environment not found. Setting it up...');
    execSync('npm run test:e2e:setup', { stdio: 'inherit' });
  }

  // 运行完整的E2E测试
  console.log('Running full E2E test suite...');
  execSync('npm run test:e2e', { stdio: 'inherit' });
  
  console.log('\n✅ Sandbox tests completed successfully!');
  
} catch (error) {
  console.error('❌ Sandbox tests failed:', error.message);
  process.exit(1);
}