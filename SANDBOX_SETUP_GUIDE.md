# 微信支付沙盒环境配置指南

本文档详细说明了如何配置和使用微信支付沙盒环境进行测试。

## 目录

1. [概述](#概述)
2. [申请沙盒环境](#申请沙盒环境)
3. [获取沙盒密钥](#获取沙盒密钥)
4. [环境变量配置](#环境变量配置)
5. [运行沙盒测试](#运行沙盒测试)
6. [常见问题](#常见问题)

## 概述

微信支付沙盒环境是官方提供的测试环境，用于模拟真实的支付流程和回调通知。它可以帮助开发者在不涉及真实资金的情况下测试支付功能。

## 申请沙盒环境

### 1. 注册微信支付商户账号

如果您还没有微信支付商户账号，需要先在[微信支付商户平台](https://pay.weixin.qq.com)注册并完成认证。

### 2. 获取API密钥

在商户平台的"账户中心"->"API安全"中设置APIv3密钥。

### 3. 下载API证书

在商户平台的"账户中心"->"API安全"中申请并下载API证书。

## 获取沙盒密钥

沙盒环境需要使用专门的沙盒签名密钥，而不是正式的API密钥。

### 方法一：通过API获取

使用正式的API密钥调用沙盒密钥获取接口：

```bash
POST https://api.mch.weixin.qq.com/sandboxnew/pay/getsignkey
```

请求参数：
- mch_id: 商户号
- nonce_str: 随机字符串
- sign: 签名
- sign_type: 签名类型（HMAC-SHA256）
- timestamp: 时间戳

### 方法二：在商户平台查看

登录微信支付商户平台，在"开发配置"->"沙箱验证"中可以查看沙盒密钥。

## 环境变量配置

在运行沙盒测试之前，需要配置以下环境变量：

```env
# 微信支付沙盒配置
WECHAT_SANDBOX_APPID=your_sandbox_appid
WECHAT_SANDBOX_MCHID=your_sandbox_mchid
WECHAT_SANDBOX_KEY=your_sandbox_key
WECHAT_SANDBOX_CERT_PATH=./sandbox-keys/apiclient_cert.pem
WECHAT_SANDBOX_KEY_PATH=./sandbox-keys/apiclient_key.pem
```

## 运行沙盒测试

### 1. 设置环境变量

```bash
export WECHAT_SANDBOX_APPID=your_sandbox_appid
export WECHAT_SANDBOX_MCHID=your_sandbox_mchid
export WECHAT_SANDBOX_KEY=your_sandbox_key
export WECHAT_SANDBOX_CERT_PATH=./sandbox-keys/apiclient_cert.pem
export WECHAT_SANDBOX_KEY_PATH=./sandbox-keys/apiclient_key.pem
```

### 2. 运行沙盒测试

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
- 正式环境使用APIv3密钥
- 沙盒环境使用沙盒签名密钥

### 3. 证书问题

确保API证书文件路径正确，并且证书文件格式正确。

### 4. 沙盒密钥过期

沙盒密钥可能会过期，需要重新获取。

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

1. **定期更新沙盒密钥**：沙盒密钥可能会过期，建议定期更新
2. **使用测试数据**：使用专门的测试数据，避免与正式数据混淆
3. **记录测试结果**：详细记录测试过程和结果，便于问题排查
4. **隔离测试环境**：确保沙盒测试环境与正式环境隔离