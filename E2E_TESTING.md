# E2E 测试环境设置指南

本文档详细说明了如何设置和运行 medusa-payment-wechat 插件的端到端测试环境。

## 目录

1. [概述](#概述)
2. [环境要求](#环境要求)
3. [设置独立的 Medusa 测试环境](#设置独立的-medusa-测试环境)
4. [安装插件](#安装插件)
5. [配置插件](#配置插件)
6. [运行 E2E 测试](#运行-e2e-测试)
7. [测试场景](#测试场景)
8. [故障排除](#故障排除)

## 概述

E2E 测试在完整的 Medusa 环境中运行，模拟真实的支付流程。这包括：

- 创建购物车
- 初始化支付会话
- 处理支付回调
- 验证支付状态更新
- 测试分账功能

## 环境要求

- Node.js v20 或更高版本
- PostgreSQL 或 SQLite 数据库
- 微信支付商户账号（用于真实测试）或使用 Mock 服务器

## 设置独立的 Medusa 测试环境

### 方法一：使用 Medusa CLI 创建新项目

```bash
# 安装 Medusa CLI
npm install -g @medusajs/cli

# 创建新项目
medusa new medusa-e2e-test

# 进入项目目录
cd medusa-e2e-test
```

### 方法二：使用 Docker 环境

```bash
# 克隆 Medusa 示例项目
git clone https://github.com/medusajs/medusa.git
cd medusa/examples/nextjs-starter

# 安装依赖
npm install
```

## 安装插件

在 Medusa 测试项目中安装 medusa-payment-wechat 插件：

```bash
# 如果插件已发布到 npm
npm install medusa-payment-wechat

# 如果使用本地插件
npm install ../path/to/medusa-payment-wechat
```

## 配置插件

在 `medusa-config.js` 中配置插件：

```javascript
const { defineConfig } = require("@medusajs/framework/utils");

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
              appid: process.env.WECHAT_APPID,
              mchid: process.env.WECHAT_MCHID,
              publicKeyPath: process.env.WECHAT_PUBLIC_KEY_PATH,
              privateKeyPath: process.env.WECHAT_PRIVATE_KEY_PATH,
              v3key: process.env.WECHAT_V3_KEY,
              domain: process.env.WECHAT_DOMAIN,
              platform_fee_percentage: process.env.WECHAT_PLATFORM_FEE_PERCENTAGE || 0.3,
            },
          },
        ],
      },
    },
  },
});
```

## 运行 E2E 测试

### 启动 Medusa 服务器

```bash
# 运行数据库迁移
npm run build
npm run migrate

# 启动服务器
npm run dev
```

### 运行 E2E 测试

在插件目录中运行 E2E 测试：

```bash
npm run test:e2e
```

## 测试场景

### 1. Native 支付流程测试

测试完整的 Native 支付流程：
1. 创建购物车
2. 添加商品
3. 初始化微信支付会话
4. 获取支付二维码
5. 模拟支付成功回调
6. 验证订单状态更新

### 2. JSAPI 支付流程测试

测试 JSAPI 支付流程：
1. 创建购物车
2. 添加商品
3. 初始化 JSAPI 支付会话
4. 获取支付参数
5. 模拟支付成功回调
6. 验证订单状态更新

### 3. 分账功能测试

测试分账功能：
1. 创建带有分账标识的支付
2. 支付成功后触发分账
3. 验证分账结果

### 4. 退款流程测试

测试退款流程：
1. 完成一笔支付
2. 发起退款请求
3. 验证退款状态

## 故障排除

### 1. 数据库连接问题

确保数据库配置正确：
```bash
# 检查数据库连接
npx medusa db:migrate
```

### 2. 插件加载失败

检查插件是否正确安装和配置：
```bash
# 查看加载的模块
npx medusa modules:list
```

### 3. 端口冲突

如果默认端口被占用，修改端口配置：
```bash
# 在 .env 文件中设置端口
PORT=9001
```

### 4. 微信支付配置问题

确保所有微信支付配置项都已正确设置：
- appid
- mchid
- 公钥和私钥路径
- v3key
- domain

## 最佳实践

1. **使用测试环境**：始终在测试环境中运行 E2E 测试，避免影响生产数据
2. **清理测试数据**：测试完成后清理创建的测试数据
3. **模拟外部依赖**：使用 Mock 服务器模拟微信支付 API
4. **并行测试**：合理设置测试超时和并发数
5. **日志记录**：详细记录测试过程中的关键步骤和错误信息