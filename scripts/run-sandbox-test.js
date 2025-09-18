#!/usr/bin/env node

/**
 * 微信支付V3测试运行脚本
 * 
 * 此脚本将：
 * 1. 验证测试环境配置
 * 2. 运行V3测试
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 检查环境变量
function checkEnvironmentVariables() {
  console.log('检查微信支付V3测试环境变量...');
  
  const requiredVars = [
    'WECHAT_TEST_APPID',
    'WECHAT_TEST_MCHID',
    'WECHAT_TEST_KEY',
    'WECHAT_TEST_CERT_PATH',
    'WECHAT_TEST_KEY_PATH'
  ];
  
  const missingVars = [];
  
  for (const envVar of requiredVars) {
    if (!process.env[envVar]) {
      missingVars.push(envVar);
    }
  }
  
  if (missingVars.length > 0) {
    console.error('缺少以下必需的环境变量:');
    missingVars.forEach(envVar => console.error(`  - ${envVar}`));
    console.error('\n请设置这些环境变量后再运行测试。');
    console.error('参考配置:');
    console.error('export WECHAT_TEST_APPID=your_appid');
    console.error('export WECHAT_TEST_MCHID=your_mchid');
    console.error('export WECHAT_TEST_KEY=your_api_v3_key');
    console.error('export WECHAT_TEST_CERT_PATH=/path/to/apiclient_cert.pem');
    console.error('export WECHAT_TEST_KEY_PATH=/path/to/apiclient_key.pem');
    process.exit(1);
  }
  
  console.log('✓ 环境变量检查通过');
}

// 检查证书文件
function checkCertificateFiles() {
  console.log('检查证书文件...');
  
  const certPath = process.env.WECHAT_TEST_CERT_PATH;
  const keyPath = process.env.WECHAT_TEST_KEY_PATH;
  
  if (!fs.existsSync(certPath)) {
    console.error(`证书文件不存在: ${certPath}`);
    process.exit(1);
  }
  
  if (!fs.existsSync(keyPath)) {
    console.error(`私钥文件不存在: ${keyPath}`);
    process.exit(1);
  }
  
  console.log('✓ 证书文件检查通过');
}

// 运行V3测试
function runV3Test() {
  console.log('运行微信支付V3测试...');
  
  try {
    execSync('npm run test:v3', { stdio: 'inherit' });
    console.log('✓ V3测试运行完成');
  } catch (error) {
    console.error('V3测试运行失败:', error.message);
    process.exit(1);
  }
}

// 主函数
function main() {
  console.log('微信支付V3测试运行器');
  console.log('=====================');
  
  // 检查环境配置
  checkEnvironmentVariables();
  checkCertificateFiles();
  
  // 运行测试
  runV3Test();
  
  console.log('\nV3测试已完成！');
}

// 执行主函数
if (require.main === module) {
  main();
}