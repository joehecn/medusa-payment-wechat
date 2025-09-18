# 微信支付插件测试指南

本文档详细说明了 medusa-payment-wechat 插件的各种测试类型、实施方法和最佳实践。

## 目录

1. [单元测试](#单元测试)
2. [集成测试](#集成测试)
3. [端到端测试](#端到端测试)
4. [性能测试](#性能测试)
5. [压力测试](#压力测试)
6. [测试命令](#测试命令)
7. [测试最佳实践](#测试最佳实践)
8. [测试任务优先级规划](#测试任务优先级规划)

## 单元测试

单元测试是验证代码中最小可测试单元的测试方法。我们使用 Jest 作为测试框架。

### 运行单元测试

```bash
npm run test
```

### 运行单元测试并生成覆盖率报告

```bash
npm run test:coverage
```

### 单元测试结构

单元测试文件位于 `src/**/__tests__` 目录中，每个测试文件对应一个源文件。

```typescript
// 示例单元测试
describe('WechatPayHelper', () => {
  beforeEach(() => {
    // 测试前的准备工作
  });

  it('should create order correctly', () => {
    // 测试逻辑
    expect(result).toEqual(expected);
  });
});
```

## 集成测试

集成测试验证插件与 Medusa 框架的集成是否正常工作。

### 当前状态

目前集成测试存在一些技术挑战：
1. Medusa v2 插件测试框架还不够成熟
2. moduleIntegrationTestRunner 无法正确加载插件模块
3. 缺少完整的 Medusa 应用环境

### 解决方案

我们采用以下策略：
1. **优先保证单元测试的完整性和代码质量** - 已完成
2. **完善 E2E 测试环境** - 进行中
3. **保持代码可测试性**，为将来添加集成测试预留支持
4. **关注 Medusa 官方进展**，当测试工具更加成熟时再重新考虑集成测试

### 运行集成测试

```bash
npm run test:integration
```

注意：当前此命令会失败，因为我们正在等待 Medusa v2 测试框架的改进。

### 集成测试结构

集成测试文件位于 `src/integration-tests` 目录中。

```typescript
import { moduleIntegrationTestRunner } from "@medusajs/test-utils";

moduleIntegrationTestRunner({
  moduleName: 'wechat-payment',
  moduleOptions: {
    // 插件配置选项
  },
  testSuite: ({ service }) => {
    describe('WechatPaymentService Integration', () => {
      it('should initialize correctly', async () => {
        // 集成测试逻辑
      });
    });
  },
});

jest.setTimeout(60 * 1000);
```

### 待办事项

- [ ] 等待 Medusa v2 完善插件测试支持
- [ ] 重新实现集成测试
- [ ] 验证插件在完整 Medusa 环境中的功能

## 端到端测试

端到端测试模拟真实用户场景，验证整个支付流程。

### 当前状态

E2E测试可以在独立的测试环境中运行，不需要依赖集成测试的成功。

### 实施方法

1. **使用现有的Medusa项目**：
   ```bash
   # 在一个独立的Medusa项目中安装我们的插件
   npm install ../path/to/medusa-payment-wechat
   ```

2. **使用Docker环境**：
   ```bash
   # 启动完整的Medusa环境
   docker-compose up -d
   ```

3. **Mock-based E2E测试**：
   创建简化的测试环境，使用模拟服务来替代外部依赖。

### E2E测试示例

``javascript
// E2E测试示例 - 可以在独立环境中运行
const axios = require('axios');

describe('WeChat Payment E2E', () => {
  const API_BASE = 'http://localhost:9000'; // Medusa服务器地址

  it('should create a payment session and get QR code', async () => {
    // 1. 创建购物车
    // 2. 初始化支付会话
    // 3. 验证返回的QR码
  });
});
```

### 运行E2E测试

```bash
npm run test:e2e
```

## 性能测试

性能测试评估支付处理的响应时间和吞吐量。

### 使用 Artillery 进行性能测试

1. 安装依赖：
```bash
npm install --save-dev artillery
```

2. 创建配置文件：
```yaml
# performance-tests/wechat-payment.yaml
config:
  target: "http://localhost:9000"
  phases:
    - duration: 60
      arrivalRate: 10
```

3. 运行性能测试：
```bash
npm run test:performance
```

## 压力测试

压力测试评估系统在高负载下的表现。

### 使用 k6 进行压力测试

1. 安装依赖：
```bash
npm install --save-dev k6
```

2. 创建测试脚本：
```javascript
// load-tests/wechat-payment.js
import http from 'k6/http';

export let options = {
  stages: [
    { duration: '30s', target: 20 },
  ],
};

export default function () {
  // 压力测试逻辑
}
```

3. 运行压力测试：
```bash
npm run test:load
```

## 测试命令

以下是在 `package.json` 中配置的测试命令：

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:integration": "NODE_OPTIONS=--experimental-vm-modules jest src/integration-tests --passWithNoTests",
    "test:e2e": "jest e2e-tests --passWithNoTests",
    "test:performance": "artillery run performance-tests/wechat-payment.yaml",
    "test:load": "k6 run load-tests/wechat-payment.js"
  }
}
```

### 脚本说明

1. **test**: 运行所有单元测试
2. **test:watch**: 监听模式下运行单元测试
3. **test:coverage**: 运行单元测试并生成覆盖率报告
4. **test:integration**: 运行集成测试（当前由于 Medusa v2 插件测试框架限制而失败）
5. **test:e2e**: 运行端到端测试
6. **test:performance**: 运行性能测试（需要安装 artillery）
7. **test:load**: 运行压力测试（需要安装 k6）

## 测试最佳实践

1. **测试覆盖率**：确保关键业务逻辑有充分的测试覆盖
2. **测试隔离**：每个测试应该独立运行，不依赖其他测试的结果
3. **测试数据**：使用模拟数据，避免依赖外部系统
4. **测试速度**：优化测试执行速度，避免不必要的延迟
5. **测试可读性**：编写清晰、易懂的测试用例
6. **持续集成**：将测试集成到 CI/CD 流程中

### 测试文件命名约定

- 单元测试：`*.test.ts`
- 集成测试：`*.integration.test.ts`
- E2E 测试：`*.e2e.test.js`
- 性能测试：`*.perf.js`
- 压力测试：`*.load.js`

### 测试环境配置

确保在测试环境中正确配置以下内容：

1. 环境变量
2. 数据库连接
3. 外部服务模拟
4. 日志级别

## 测试任务优先级规划

为了确保插件质量和稳定性，我们按照以下优先级规划测试任务：

### 高优先级 (P0) - 必须实现
1. **核心支付功能测试**
   - Native支付流程测试
   - JSAPI支付流程测试
   - 支付状态更新测试
   - 支付回调处理测试

2. **分账功能测试**
   - 自动分账逻辑测试
   - 分账接收方配置测试
   - 分账状态跟踪测试

3. **退款功能测试**
   - 退款请求处理测试
   - 退款状态更新测试
   - 部分退款测试

### 中优先级 (P1) - 建议实现
1. **集成测试**
   - WechatPaymentService与Medusa框架集成测试
   - ProfitSharingSubscriber事件订阅测试
   - ReconciliationJob定时任务测试

2. **异常处理测试**
   - 网络异常处理测试
   - 签名验证失败测试
   - 重复请求处理测试

3. **Webhook安全测试**
   - 签名验证测试
   - 幂等性测试
   - 恶意请求防护测试

### 低优先级 (P2) - 可选实现
1. **端到端测试**
   - 完整购物流程测试
   - 用户界面交互测试
   - 多浏览器兼容性测试

2. **性能测试**
   - 并发支付处理测试
   - 响应时间测试
   - 资源消耗测试

3. **压力测试**
   - 高并发场景测试
   - 长时间运行稳定性测试
   - 极限负载测试

### 任务实施建议

1. **按优先级逐步实施**：先完成高优先级测试，再逐步实现中低优先级测试
2. **持续集成**：将测试集成到CI/CD流程中，确保每次提交都通过测试
3. **定期评审**：定期评审测试覆盖率和测试效果，及时补充和完善测试用例
4. **文档更新**：随着测试任务的实施，及时更新测试文档和相关说明

通过遵循这个优先级规划，可以确保在有限的时间和资源内，最大化测试的价值和效果。