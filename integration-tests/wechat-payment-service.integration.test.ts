import { moduleIntegrationTestRunner } from '@medusajs/test-utils';

// Set a longer timeout for integration tests
jest.setTimeout(60 * 1000);

/*
 * 注意：当前集成测试由于以下原因无法正常运行：
 * 1. Medusa v2 的插件测试框架还不够成熟
 * 2. moduleIntegrationTestRunner 无法正确加载插件模块
 * 3. 缺少完整的 Medusa 应用环境
 *
 * 我们已将集成测试标记为待办事项，等待 Medusa v2 测试框架的改进。
 * 目前请优先运行单元测试和 E2E 测试来验证插件功能。
 *
 * 相关问题：
 * - https://github.com/medusajs/medusa/issues/11863
 * - https://github.com/medusajs/medusa/issues/9320
 */

moduleIntegrationTestRunner({
  moduleName: 'wechat-payment',
  moduleOptions: {
    appid: 'test-appid',
    mchid: 'test-mchid',
    privateKey: 'mock-private-key',
    publicKey: 'mock-public-key',
    v3key: 'test-v3key',
    domain: 'https://test.example.com',
  },
  testSuite: ({ service }) => {
    describe('WechatPaymentService Integration', () => {
      it('should initialize the wechat payment service', async () => {
        // Simply test that the service can be resolved
        expect(service).toBeDefined();
      });
    });
  },
});
