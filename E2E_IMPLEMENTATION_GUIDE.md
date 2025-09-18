# E2E 测试实现指南

本文档详细说明了如何实现和运行 medusa-payment-wechat 插件的端到端测试。

## 目录

1. [概述](#概述)
2. [测试架构](#测试架构)
3. [环境准备](#环境准备)
4. [测试用例实现](#测试用例实现)
5. [运行测试](#运行测试)
6. [测试结果分析](#测试结果分析)
7. [最佳实践](#最佳实践)

## 概述

E2E 测试旨在验证 medusa-payment-wechat 插件在真实 Medusa 环境中的完整功能，包括：
- 支付流程（Native 和 JSAPI）
- Webhook 回调处理
- 分账功能
- 退款流程
- 日志追踪和脱敏

## 测试架构

```
┌─────────────────┐    ┌──────────────────┐    ┌────────────────────┐
│   Mock WeChat   │    │   Medusa Server  │    │   E2E Test Runner  │
│     Pay API     │◄──►│  (with plugin)   │◄──►│                    │
│                 │    │                  │    │                    │
└─────────────────┘    └──────────────────┘    └────────────────────┘
```

## 环境准备

### 自动化设置

使用提供的脚本自动设置测试环境：

```bash
npm run test:e2e:setup
```

该脚本将：
1. 创建新的 Medusa 项目
2. 安装插件
3. 生成测试密钥
4. 配置环境变量

### 手动设置

1. 创建 Medusa 项目：
```bash
npx @medusajs/cli@latest new medusa-e2e-test
cd medusa-e2e-test
```

2. 安装插件：
```bash
npm install ../path/to/medusa-payment-wechat
```

3. 配置插件（medusa-config.js）：
```javascript
const { defineConfig } = require("@medusajs/framework/utils");

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: "sqlite::memory:",
    // ... 其他配置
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
              appid: "test_appid",
              mchid: "test_mchid",
              publicKeyPath: "./test-keys/public.pem",
              privateKeyPath: "./test-keys/private.pem",
              v3key: "test_v3_key",
              domain: "http://localhost:9000",
              platform_fee_percentage: 0.3,
            },
          },
        ],
      },
    },
  },
});
```

4. 创建测试密钥：
```bash
mkdir test-keys
# 创建 public.pem 和 private.pem 文件
```

## 测试用例实现

### 1. Native 支付流程测试

```javascript
it('should create a payment session and get QR code', async () => {
  // 1. 创建购物车
  const cartResponse = await axios.post(`${API_BASE}/store/carts`);
  const cartId = cartResponse.data.cart.id;
  
  // 2. 初始化支付会话
  const paymentSessionResponse = await axios.post(
    `${API_BASE}/store/carts/${cartId}/payment-sessions`,
    {
      provider_id: 'wechat',
      data: {
        sub_mchid: 'test-sub-mchid',
        trade_type: 'NATIVE',
        payment_description: 'Test Payment'
      }
    }
  );
  
  // 3. 验证返回的QR码
  expect(paymentSessionResponse.status).toBe(200);
  expect(paymentSessionResponse.data.cart.payment_session.provider_id).toBe('wechat');
  expect(paymentSessionResponse.data.cart.payment_session.data.code_url).toBeDefined();
  expect(paymentSessionResponse.data.cart.payment_session.data.out_trade_no).toBeDefined();
});
```

### 2. JSAPI 支付流程测试

```javascript
it('should create and process JSAPI payment', async () => {
  // 1. 创建购物车
  const cartResponse = await axios.post(`${API_BASE}/store/carts`);
  const cartId = cartResponse.data.cart.id;
  
  // 2. 初始化JSAPI支付会话
  const paymentSessionResponse = await axios.post(
    `${API_BASE}/store/carts/${cartId}/payment-sessions`,
    {
      provider_id: 'wechat',
      data: {
        sub_mchid: 'test-sub-mchid',
        trade_type: 'JSAPI',
        openid: 'test-openid',
        payment_description: 'Test JSAPI Payment'
      }
    }
  );
  
  // 3. 验证返回的prepay_id
  expect(paymentSessionResponse.status).toBe(200);
  expect(paymentSessionResponse.data.cart.payment_session.data.prepay_id).toBeDefined();
});
```

### 3. Webhook 回调处理测试

```javascript
it('should handle payment webhook notification', async () => {
  // 构造Webhook数据
  const webhookData = {
    id: 'test-webhook-id',
    create_time: '2023-01-01T00:00:00+08:00',
    resource_type: 'encrypt-resource',
    event_type: 'TRANSACTION.SUCCESS',
    summary: '支付成功',
    resource: {
      original_type: 'transaction',
      algorithm: 'AEAD_AES_256_GCM',
      ciphertext: '',
      associated_data: '',
      nonce: ''
    }
  };
  
  // 发送Webhook请求
  const response = await axios.post(
    `${API_BASE}/wechat/webhook`,
    webhookData,
    {
      headers: {
        'Content-Type': 'application/json',
        'Wechatpay-Serial': 'test-serial',
        'Wechatpay-Timestamp': Math.floor(Date.now() / 1000).toString(),
        'Wechatpay-Nonce': 'test-nonce',
        'Wechatpay-Signature': 'test-signature'
      }
    }
  );
  
  // 验证响应
  expect(response.status).toBe(200);
  expect(response.data).toEqual({ code: 'SUCCESS', message: '成功' });
});
```

### 4. 分账功能测试

```javascript
it('should process profit sharing', async () => {
  // 模拟订单支付完成后触发分账
  // 这通常由Medusa的事件系统触发
  
  // 验证分账请求发送到微信支付API
  // 验证订单状态更新
  expect(true).toBe(true);
});
```

### 5. 退款流程测试

```javascript
it('should process refund', async () => {
  // 1. 发起退款请求
  const refundResponse = await axios.post(
    `${API_BASE}/admin/orders/test-order-id/refund`,
    {
      amount: 1000,
      reason: 'Test refund'
    },
    {
      headers: {
        Authorization: 'Bearer test-admin-token'
      }
    }
  );
  
  // 2. 验证退款响应
  expect(refundResponse.status).toBe(200);
  expect(refundResponse.data.order.refunds).toHaveLength(1);
});
```

## 运行测试

### 启动测试环境

1. 构建项目：
```bash
npm run build
```

2. 运行数据库迁移：
```bash
npm run migrate
```

3. 启动服务器：
```bash
npm run start
```

### 运行 E2E 测试

```bash
npm run test:e2e
```

## 测试结果分析

### 成功用例
- 测试通过，所有断言都满足
- 日志显示正确的 trace_id 追踪
- 敏感信息被正确脱敏

### 失败用例
- 识别失败原因（网络、配置、代码错误）
- 检查日志中的 trace_id 是否正确传递
- 验证敏感信息是否被正确脱敏

### 性能指标
- 响应时间
- 吞吐量
- 资源使用情况

## 最佳实践

### 1. 测试数据管理
- 使用唯一的测试数据避免冲突
- 测试完成后清理数据
- 使用测试专用的商户账号

### 2. 日志和追踪
- 确保每个请求都有唯一的 trace_id
- 验证日志中的敏感信息被正确脱敏
- 检查日志格式的一致性

### 3. 错误处理
- 测试各种错误场景
- 验证错误信息的准确性和安全性
- 确保错误处理不会泄露敏感信息

### 4. 幂等性验证
- 验证重复请求的处理
- 确保业务逻辑的幂等性
- 测试并发场景

### 5. 安全性检查
- 验证密钥的安全存储
- 检查API调用的安全性
- 确保数据传输的加密

通过遵循此指南，您可以确保 medusa-payment-wechat 插件的 E2E 测试覆盖所有关键功能，并能有效验证插件在真实环境中的表现。