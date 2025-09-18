#!/usr/bin/env node

/**
 * E2E测试环境设置脚本
 * 
 * 此脚本将：
 * 1. 创建测试用的Medusa项目目录
 * 2. 创建基本的package.json
 * 3. 安装medusa-payment-wechat插件
 * 4. 配置必要的环境变量
 * 5. 生成测试用的密钥文件
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// 创建测试目录
const testDir = path.join(__dirname, '..', 'e2e-test-env');
if (!fs.existsSync(testDir)) {
  fs.mkdirSync(testDir, { recursive: true });
}

// 进入测试目录
process.chdir(testDir);

console.log('Setting up E2E test environment...');

try {
  // 1. 创建Medusa项目目录
  console.log('1. Creating Medusa project directory...');
  const projectDir = path.join(testDir, 'medusa-e2e-test');
  if (!fs.existsSync(projectDir)) {
    fs.mkdirSync(projectDir);
  }
  
  // 进入项目目录
  process.chdir(projectDir);
  
  // 2. 创建基本的package.json
  console.log('2. Creating package.json...');
  const packageJson = {
    "name": "medusa-e2e-test",
    "version": "1.0.0",
    "description": "E2E test environment for medusa-payment-wechat",
    "main": "index.js",
    "scripts": {
      "build": "tsc",
      "start": "medusa develop",
      "migrate": "medusa migrations run"
    },
    "dependencies": {
      "@medusajs/framework": "^2.0.0",
      "@medusajs/payment": "^2.0.0"
    }
  };
  
  fs.writeFileSync('package.json', JSON.stringify(packageJson, null, 2));
  
  // 3. 安装依赖
  console.log('3. Installing dependencies...');
  execSync('npm install', { stdio: 'inherit' });
  
  // 4. 安装微信支付插件（本地链接）
  console.log('4. Installing wechat payment plugin...');
  const pluginPath = path.join(__dirname, '..');
  execSync(`npm install file:${pluginPath}`, { stdio: 'inherit' });
  
  // 5. 创建测试用的密钥目录
  const keysDir = path.join(process.cwd(), 'test-keys');
  if (!fs.existsSync(keysDir)) {
    fs.mkdirSync(keysDir);
  }
  
  // 6. 生成测试用的密钥文件
  console.log('5. Generating test keys...');
  const publicKey = `-----BEGIN PUBLIC KEY-----
MFwwDQYJKoZIhvcNAQEBBQADSwAwSAJBANL378k3RiZHWx5AfJqdH9xRNBmD9wGD
2iRe41HdTNF8RUhNnHit5NpMNtGL0NPTSSpPjjI1kJfVorRvaQerUgkCAwEAAQ==
-----END PUBLIC KEY-----`;
  
  const privateKey = `-----BEGIN PRIVATE KEY-----
MIIBVQIBADANBgkqhkiG9w0BAQEFAASCAT8wggE7AgEAAkEA0vfvyTdGJkdbHkB8
mp0f3FE0GYP3AYPaJF7jUd1M0XxFSE2ceK3k2kw20YvQ09NJKk+OMjWQl9WitG9p
B6tSCQIDAQABAkA2SimBrWC2/wvauBuYqjCFwLvYiRYqZKThq6Y/G+2CZsSESTO+
cOFRgxPLq5Ev9bxod7aZToH3l5E8VuzOjy7BAiEA6Nqt4IbsN2DwbY62QwYMYZGr
pIgX2nE2pjjCt1fQvWcCIQDJt5rR8aLYBHPVg/2BvtGgqiEnV2VbX0t5m6q9f2F/
5QIgU5gi7AYQ/qIfG5WvLuhKZ7+Asg0qpy8ikFW454gQ0QcCIQC6gqfYnZD5WpL+
2R1MrjHIXeWYZm0gN7m0N1ZDnO0O8QIgU5GIi8WZ6887Hjq7979CkivdXCuS5PhJ
N37TnkYwO6M=
-----END PRIVATE KEY-----`;
  
  fs.writeFileSync(path.join(keysDir, 'public.pem'), publicKey);
  fs.writeFileSync(path.join(keysDir, 'private.pem'), privateKey);
  
  // 7. 创建测试配置文件
  console.log('6. Creating test configuration...');
  const medusaConfig = `const { defineConfig } = require("@medusajs/framework/utils");

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL || "sqlite::memory:",
    http: {
      storeCors: process.env.STORE_CORS || "http://localhost:8000",
      adminCors: process.env.ADMIN_CORS || "http://localhost:7000,http://localhost:7001",
      authCors: process.env.AUTH_CORS || "http://localhost:8000",
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },
  modules: {
    payment: {
      resolve: "@medusajs/payment",
      options: {
        providers: [
          {
            resolve: "medusa-payment-wechat",
            id: "wechat",
            options: {
              appid: process.env.WECHAT_APPID || "test_appid",
              mchid: process.env.WECHAT_MCHID || "test_mchid",
              publicKeyPath: process.env.WECHAT_PUBLIC_KEY_PATH || "./test-keys/public.pem",
              privateKeyPath: process.env.WECHAT_PRIVATE_KEY_PATH || "./test-keys/private.pem",
              v3key: process.env.WECHAT_V3_KEY || "test_v3_key",
              domain: process.env.WECHAT_DOMAIN || "http://localhost:9000",
              platform_fee_percentage: process.env.WECHAT_PLATFORM_FEE_PERCENTAGE || 0.3,
            },
          },
        ],
      },
    },
  },
});`;
  
  fs.writeFileSync('medusa-config.js', medusaConfig);
  
  // 8. 创建.env文件
  console.log('7. Creating environment variables...');
  const envContent = `NODE_ENV=development
PORT=9000
DATABASE_URL=sqlite::memory:
JWT_SECRET=supersecret
COOKIE_SECRET=supersecret
STORE_CORS=http://localhost:8000
ADMIN_CORS=http://localhost:7000,http://localhost:7001
AUTH_CORS=http://localhost:8000

# WeChat Pay Configuration
WECHAT_APPID=test_appid
WECHAT_MCHID=test_mchid
WECHAT_PUBLIC_KEY_PATH=./test-keys/public.pem
WECHAT_PRIVATE_KEY_PATH=./test-keys/private.pem
WECHAT_V3_KEY=test_v3_key
WECHAT_DOMAIN=http://localhost:9000
WECHAT_PLATFORM_FEE_PERCENTAGE=0.3
`;
  
  fs.writeFileSync('.env', envContent);
  
  console.log('E2E test environment setup completed successfully!');
  console.log('');
  console.log('To run the tests, you need to:');
  console.log('1. Manually install Medusa CLI: npm install -g @medusajs/cli');
  console.log('2. cd ' + projectDir);
  console.log('3. Run: medusa migrations run');
  console.log('4. Run: medusa develop (in background)');
  console.log('5. In another terminal, cd ' + pluginPath);
  console.log('6. Run: npm run test:e2e');
  
} catch (error) {
  console.error('Failed to setup E2E test environment:', error.message);
  process.exit(1);
}