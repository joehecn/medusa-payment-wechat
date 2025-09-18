# 微信支付V3测试环境设置指南

本文档详细说明了如何配置和使用微信支付V3测试环境进行测试。

## 目录

1. [概述](#概述)
2. [申请测试环境](#申请测试环境)
3. [获取API密钥](#获取api密钥)
4. [环境变量配置](#环境变量配置)
5. [运行测试](#运行测试)
6. [常见问题](#常见问题)

## 概述

微信支付V3版本没有独立的沙箱环境，主要通过测试商户号和模拟API进行测试。开发者可以使用测试商户号来验证支付功能，而无需涉及真实资金。

## 申请测试环境

### 1. 注册微信支付商户账号

如果您还没有微信支付商户账号，需要先在[微信支付商户平台](https://pay.weixin.qq.com)注册并完成认证。

### 2. 申请测试权限

在商户平台申请测试权限，获取测试商户号。

## 获取API密钥

### 1. 设置APIv3密钥

在商户平台的"账户中心"->"API安全"中设置APIv3密钥。

### 2. 申请API证书

在商户平台的"账户中心"->"API安全"中申请并下载API证书。

## 环境变量配置

在运行测试之前，需要配置以下环境变量：

```env
# 微信支付测试配置
WECHAT_TEST_APPID=your_test_appid
WECHAT_TEST_MCHID=your_test_mchid
WECHAT_TEST_KEY=your_api_v3_key
WECHAT_TEST_CERT_PATH=./test-keys/apiclient_cert.pem
WECHAT_TEST_KEY_PATH=./test-keys/apiclient_key.pem
```

## 运行测试

### 1. 设置环境变量

```bash
export WECHAT_TEST_APPID=your_test_appid
export WECHAT_TEST_MCHID=your_test_mchid
export WECHAT_TEST_KEY=your_api_v3_key
export WECHAT_TEST_CERT_PATH=./test-keys/apiclient_cert.pem
export WECHAT_TEST_KEY_PATH=./test-keys/apiclient_key.pem
```

### 2. 运行V3测试

```bash
npm run test:sandbox
```

## 常见问题

### 1. 404错误

如果遇到404错误，检查API URL是否正确。V3版本的API URL格式为：
```
https://api.mch.weixin.qq.com/v3/pay/transactions/native
```

### 2. 签名错误

确保使用正确的签名算法和密钥：
- 使用APIv3密钥进行签名
- 确保证书文件正确

### 3. 证书问题

确保API证书文件路径正确，并且证书文件格式正确。

### 4. 权限问题

确保测试商户号具有相应的测试权限。

## 测试用例说明

### Native支付测试

测试Native支付流程：
1. 创建支付订单
2. 获取支付二维码
3. 验证返回结果

### 订单查询测试

测试订单状态查询：
1. 使用订单号查询订单状态
2. 验证返回的订单信息

### 完整流程测试

测试完整的支付流程：
1. 创建订单
2. 查询订单状态
3. 验证整个流程的正确性

## 最佳实践

1. **定期更新密钥**：API密钥可能会过期，建议定期更新
2. **使用测试数据**：使用专门的测试数据，避免与正式数据混淆
3. **记录测试结果**：详细记录测试过程和结果，便于问题排查
4. **隔离测试环境**：确保测试环境与正式环境隔离