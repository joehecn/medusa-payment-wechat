#!/usr/bin/env node

/**
 * E2E测试试点实施脚本
 * 
 * 此脚本用于运行核心E2E测试用例，作为小范围试点实施的一部分
 */

const { execSync } = require('child_process');
const path = require('path');

// 进入项目目录
const projectDir = path.join(__dirname, '..');
process.chdir(projectDir);

console.log('Running E2E Pilot Test...');

try {
  // 运行核心测试用例：Native支付流程测试
  console.log('1. Running Native Payment Flow Test...');
  execSync('npm run test:e2e -- --testNamePattern="should create a payment session and get QR code"', { 
    stdio: 'inherit' 
  });
  
  console.log('\n✅ Pilot test completed successfully!');
  console.log('\nNext steps:');
  console.log('1. Review the test results above');
  console.log('2. If successful, consider expanding the pilot to include more test cases');
  console.log('3. Run the full E2E test suite with: npm run test:e2e');
  
} catch (error) {
  console.error('❌ Pilot test failed:', error.message);
  process.exit(1);
}