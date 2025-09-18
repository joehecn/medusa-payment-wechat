# 微信支付V3测试说明

本文档详细说明了如何配置和运行微信支付V3测试。

## 目录

1. [概述](#概述)
2. [准备工作](#准备工作)
3. [配置测试环境](#配置测试环境)
4. [运行测试](#运行测试)
5. [查看测试结果](#查看测试结果)
6. [故障排除](#故障排除)

## 概述

微信支付V3版本没有独立的沙箱环境，主要通过测试商户号和模拟API进行测试。通过使用测试商户号，开发者可以在不涉及真实资金的情况下测试支付功能。

## 准备工作

### 1. 获取测试环境访问权限

- 注册微信支付商户账号
- 在商户平台申请测试权限
- 获取测试商户号

### 2. 准备证书文件

将以下证书文件放置在 [test-keys](file:///Users/hemiao/freedom/wine/medusa-payment-wechat/test-keys) 目录中：
- `apiclient_cert.pem` - API证书
- `apiclient_key.pem` - API私钥

## 配置测试环境

### 1. 复制环境配置文件

```bash
cp .env.sandbox.example .env.test
```

### 2. 编辑环境配置文件

```bash
nano .env.test
```

填写以下配置项：
- `WECHAT_TEST_APPID` - 测试环境AppID
- `WECHAT_TEST_MCHID` - 测试环境商户号
- `WECHAT_TEST_KEY` - APIv3密钥
- `WECHAT_TEST_CERT_PATH` - API证书文件路径
- `WECHAT_TEST_KEY_PATH` - API私钥文件路径

### 3. 加载环境变量

```bash
source .env.test
```

## 运行测试

### 方法一：使用npm脚本

```bash
npm run test:v3
```

### 方法二：使用专用测试运行器

```bash
npm run test:v3:run
```

## 查看测试结果

测试运行完成后，将显示测试结果：

```
PASS  e2e-tests/wechat-payment.sandbox.test.js
  WeChat Payment V3 Test
    ✓ should create a payment session in test environment (176 ms)
    ✓ should query order status in test environment (28 ms)
    ✓ should complete full payment flow in test environment (2 ms)

Test Suites: 1 passed, 1 total
Tests:       3 passed, 3 total
```

## 故障排除

### 1. 环境变量未设置

错误信息：
```
缺少以下必需的环境变量:
  - WECHAT_TEST_APPID
  - WECHAT_TEST_MCHID
```

解决方案：
确保所有必需的环境变量都已正确设置。

### 2. 证书文件不存在

错误信息：
```
证书文件不存在: ./test-keys/apiclient_cert.pem
```

解决方案：
检查证书文件路径是否正确，文件是否存在。

### 3. API调用失败

错误信息：
```
创建支付订单失败: Request failed with status code 404
```

解决方案：
- 检查API URL是否正确
- 验证API密钥是否正确
- 确认证书文件是否有效

### 4. 签名错误

错误信息：
```
签名验证失败
```

解决方案：
- 检查API密钥是否正确
- 验证签名算法是否正确实现
- 确保时间戳在有效范围内

## 测试用例说明

### Native支付测试

测试Native支付流程，包括：
1. 创建支付订单
2. 获取支付二维码
3. 验证返回结果

### 订单查询测试

测试订单状态查询功能，包括：
1. 使用订单号查询订单状态
2. 验证返回的订单信息

### 完整流程测试

测试完整的支付流程，包括：
1. 创建订单
2. 查询订单状态
3. 验证整个流程的正确性

## 最佳实践

1. **定期更新配置**：API密钥可能会过期，需要定期更新
2. **使用独立环境**：确保测试环境与正式环境隔离
3. **记录测试结果**：详细记录测试过程和结果，便于问题排查
4. **自动化测试**：将V3测试集成到CI/CD流程中