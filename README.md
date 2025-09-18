# Medusa v2 微信支付插件（服务商模式）

本插件为 Medusa v2 提供微信支付功能，支持服务商模式和自动分账机制。

## 功能特性

- ✅ 微信支付集成（Native & JSAPI）
- ✅ 服务商模式支持
- ✅ 自动分账机制
- ✅ 支付状态管理
- ✅ 退款处理
- ✅ Webhook 验证
- ✅ 幂等性处理

## 安装

```bash
npm install medusa-payment-wechat
```

## 配置

在 `medusa-config.js` 中添加以下配置：

```javascript
module.exports = defineConfig({
  // ... 其他配置
  modules: {
    'wechat-payment': {
      resolve: './modules/payment',
      options: {
        appid: process.env.WECHAT_APPID,
        mchid: process.env.WECHAT_MCHID,
        publicKeyPath: process.env.WECHAT_PUBLIC_KEY_PATH,
        privateKeyPath: process.env.WECHAT_PRIVATE_KEY_PATH,
        v3key: process.env.WECHAT_V3_KEY,
        domain: process.env.DOMAIN,
        platform_fee_percentage: 0.3, // 平台抽成比例，默认30%
      },
    },
  },
});
```

## 使用方法

### 1. 初始化支付会话

```typescript
const paymentSession = await paymentService.initiatePayment({
  amount: 10000, // 金额（分）
  currency_code: 'CNY',
  data: {
    sub_mchid: '子商户ID',
    payment_description: '商品购买',
    trade_type: 'NATIVE', // 或 'JSAPI'
    openid: '用户openid', // JSAPI支付必需
    profit_sharing: true, // 是否启用分账
  },
});
```

### 2. 获取支付二维码

``typescript
const qrCodeUrl = paymentSession.data.code_url; // Native支付
```

### 3. 处理支付回调

插件会自动处理微信支付回调，并更新支付状态。

### 4. 自动分账

当订单支付成功后，插件会根据以下规则自动执行分账：

1. 检查支付会话中是否启用了分账（`profit_sharing: true`）
2. 从订单元数据中获取分账规则（`profit_sharing_receivers`）
3. 按比例分配金额给各参与方

分账规则示例：

```typescript
const order = await orderService.create({
  // ... 订单数据
  metadata: {
    profit_sharing_receivers: [
      {
        type: 'MERCHANT_ID',
        account: '商户ID',
        weight: 1, // 权重
        description: '商家结算',
      },
      // 可以添加更多接收方
    ],
  },
});
```

## 核心组件

### WechatPaymentService

实现 Medusa 的支付提供者接口，处理所有支付相关操作。

### WechatPayHelper

封装微信支付 API 调用。

### ProfitSharingSubscriber

监听订单支付成功事件，自动执行分账。

## 健壮性与未来改进方向

为了确保插件在生产环境中的稳定和安全，我们对照了微信支付的官方最佳实践，并识别出以下关键的改进方向。

### 与业界最佳实践的对比

| 最佳实践 | 当前代码状态 | 改进建议 | 优先级 |
| :--- | :--- | :--- | :--- |
| **1. 回调通知必须验签** | ✅ **已修复**：`verifySignature` 方法现已调用官方库进行验签和解密。 | 无。 | **已完成** |
| **2. 保证业务逻辑的幂等性** | ✅ **已实现**：为当前所有 Webhook 触发的业务（分账）增加了幂等性检查。 | **注意**：未来新增的、由 Webhook 触发的关键业务，都必须遵循"检查-执行-标记"模式以保证幂等性。 | **已完成** |
| **3. 建立对账机制** | ✅ **已实现**：通过后台定时任务，主动查询并捕获"掉单"，确保数据最终一致。 | 无。 | **已完成** |
| **4. 密钥/证书的安全存储** | ✅ **已实现**：配置支持从文件路径或直接从环境变量读取密钥内容，方便容器化部署。 | 无。 | **已完成** |
| **5. 详细的错误处理** | ✅ **已实现**：通过 TDD 对关键 API 调用（支付、退款、取消、分账）的 `catch` 块进行了重构，可区分业务错误和未知错误。 | 无。 | **已完成** |
| **6. 日志脱敏与追溯** | ✅ **已实现**：增强日志功能，为请求链路增加 `trace_id`，并在日志中对 `openid` 等敏感信息进行脱敏处理。 | 无。 | **已完成** |

## 链路追踪机制

本插件实现了完整的链路追踪机制，确保在复杂的支付流程中能够追踪每个请求的完整路径。

### 核心组件

1. **RequestContext**: 请求上下文管理器，用于在异步操作中传递请求上下文信息
2. **Logger**: 增强的日志记录器，自动包含 trace_id
3. **AsyncLocalStorage**: 使用 Node.js 的异步本地存储来维护请求上下文

### 使用方式

```typescript
import { RequestContext } from './utils/request-context';

// 在请求入口处设置上下文
const traceId = 'unique-trace-id';
RequestContext.runWith(traceId, async () => {
  // 在这个上下文中的所有操作都会共享同一个 traceId
  const logger = RequestContext.getLogger();
  logger.info('Processing payment');
  
  // 异步操作也会保持上下文
  await processPayment();
});
```

### 日志脱敏

日志系统自动对敏感信息进行脱敏处理，包括：
- `openid`
- `sub_openid` 
- `account`

脱敏规则：保留前3位和后2位，中间用星号(*)替代。

## 生产环境部署建议

1. 确保 SSL 证书有效（微信支付要求 HTTPS）
2. 配置正确的域名和回调地址
3. 妥善保管密钥文件，限制访问权限
4. 监控日志，及时发现和处理异常
5. 定期更新依赖包，确保安全性

## 测试

有关如何运行和编写测试的详细信息，请参阅 [测试指南](TESTING.md)。

我们采用分层测试策略：

1. **单元测试**：使用 Jest 编写，覆盖核心业务逻辑
2. **集成测试**：验证插件与 Medusa 框架的集成（当前由于 Medusa v2 插件测试框架限制而暂缓）
3. **E2E 测试**：在完整的 Medusa 环境中测试整个支付流程

我们还采用了**混合测试策略**，结合了Mock测试和微信支付V3测试：

- **Mock测试**：用于快速验证核心逻辑，执行速度快，适合开发过程中的快速反馈
- **微信支付V3测试**：使用测试商户号进行完整验证，模拟真实环境，确保端到端功能正确性

有关混合测试策略的详细信息，请参阅 [混合测试策略指南](HYBRID_TESTING_STRATEGY.md)。

有关 E2E 测试环境的设置，请参阅 [E2E 测试指南](E2E_TESTING.md)。

有关 E2E 测试的具体实现，请参阅 [E2E 实现指南](E2E_IMPLEMENTATION_GUIDE.md)。

有关微信支付V3测试的详细信息，请参阅 [V3 测试指南](TEST_ENV_SETUP_GUIDE.md)。

## 贡献

欢迎提交 Issue 和 Pull Request 来改进这个插件。
