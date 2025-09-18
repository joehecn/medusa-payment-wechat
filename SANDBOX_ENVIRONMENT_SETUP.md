# 微信支付沙盒环境配置指南

本文档详细说明了如何配置和使用微信支付沙盒环境进行测试。

## 目录

1. [概述](#概述)
2. [沙盒环境申请](#沙盒环境申请)
3. [环境变量配置](#环境变量配置)
4. [证书配置](#证书配置)
5. [运行沙盒测试](#运行沙盒测试)
6. [常见问题](#常见问题)

## 概述

微信支付沙盒环境是微信支付官方提供的测试环境，用于在不涉及真实资金的情况下测试支付功能。沙盒环境提供了与生产环境相同的API接口，但使用模拟的数据和流程。

## 沙盒环境申请

### 1. 登录微信支付商户平台
访问 [微信支付商户平台](https://pay.weixin.qq.com/) 并使用您的商户账户登录。

### 2. 进入开发配置
1. 在商户平台中，点击"开发配置"
2. 选择"沙箱环境"选项卡
3. 获取沙箱环境的API密钥

### 3. 获取沙箱密钥
沙箱环境需要特殊的API密钥，可以通过以下方式获取：
1. 调用获取沙箱密钥接口
2. 或在商户平台沙箱环境页面直接查看

## 环境变量配置

在运行沙盒测试之前，需要配置以下环境变量：

```bash
# 微信支付沙盒配置
WECHAT_SANDBOX_APPID=your_sandbox_appid
WECHAT_SANDBOX_MCHID=your_sandbox_mchid
WECHAT_SANDBOX_KEY=your_sandbox_api_key
WECHAT_SANDBOX_CERT_PATH=/path/to/your/sandbox/cert.pem
WECHAT_SANDBOX_KEY_PATH=/path/to/your/sandbox/key.pem
```

### 配置方法

1. **环境变量文件**：创建 `.env.sandbox` 文件：
```bash
# .env.sandbox
WECHAT_SANDBOX_APPID=your_sandbox_appid
WECHAT_SANDBOX_MCHID=your_sandbox_mchid
WECHAT_SANDBOX_KEY=your_sandbox_api_key
WECHAT_SANDBOX_CERT_PATH=./sandbox-keys/cert.pem
WECHAT_SANDBOX_KEY_PATH=./sandbox-keys/key.pem
```

2. **命令行设置**：
```bash
export WECHAT_SANDBOX_APPID=your_sandbox_appid
export WECHAT_SANDBOX_MCHID=your_sandbox_mchid
export WECHAT_SANDBOX_KEY=your_sandbox_api_key
export WECHAT_SANDBOX_CERT_PATH=./sandbox-keys/cert.pem
export WECHAT_SANDBOX_KEY_PATH=./sandbox-keys/key.pem
```

## 证书配置

### 1. 获取证书
1. 登录微信支付商户平台
2. 进入"账户中心" -> "API安全"
3. 下载API证书

### 2. 配置证书路径
将证书文件放置在项目目录中，例如：
```
project-root/
├── sandbox-keys/
│   ├── cert.pem
│   └── key.pem
```

### 3. 证书格式
确保证书文件是PEM格式，内容如下：
```
-----BEGIN CERTIFICATE-----
...
-----END CERTIFICATE-----
```

## 运行沙盒测试

### 1. 确保环境变量已设置
```bash
source .env.sandbox
```

### 2. 运行沙盒测试
```bash
npm run test:sandbox
```

### 3. 查看测试结果
测试结果将显示API调用的成功或失败情况，以及详细的错误信息。

## 常见问题

### 1. 沙箱密钥获取失败
**问题**：无法获取沙箱环境的API密钥
**解决方案**：
- 确认商户账户已开通沙箱环境权限
- 检查网络连接是否正常
- 确认调用获取沙箱密钥接口的参数正确

### 2. 证书验证失败
**问题**：API调用时证书验证失败
**解决方案**：
- 检查证书文件路径是否正确
- 确认证书文件格式正确
- 确保证书文件权限设置正确

### 3. 签名验证失败
**问题**：API调用时签名验证失败
**解决方案**：
- 检查API密钥是否正确
- 确认签名算法实现正确
- 验证请求参数是否完整

### 4. 网络连接问题
**问题**：无法连接到微信支付沙箱环境
**解决方案**：
- 检查网络连接是否正常
- 确认防火墙设置允许访问微信支付API
- 尝试使用代理服务器

通过正确配置沙盒环境，您可以验证插件与微信支付服务的真实集成情况，确保在生产环境中的稳定运行。