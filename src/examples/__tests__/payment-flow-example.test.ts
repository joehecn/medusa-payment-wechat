import { PaymentFlowExample } from '../payment-flow-example';
import { RequestContext } from '../../utils/request-context';

describe('PaymentFlowExample', () => {
  let paymentFlow: PaymentFlowExample;

  beforeEach(() => {
    paymentFlow = new PaymentFlowExample();
  });

  describe('processPayment', () => {
    it('should process payment successfully with tracing', async () => {
      const orderId = 'order-12345';
      const amount = 1500;

      const result = await paymentFlow.processPayment(orderId, amount);

      expect(result.success).toBe(true);
      expect(result.orderId).toBe(orderId);
      expect(result.status).toBe('authorized');
    });

    it('should handle payment processing errors with tracing', async () => {
      const orderId = 'invalid-order';
      const amount = 100;

      await expect(paymentFlow.processPayment(orderId, amount)).rejects.toThrow(
        `Invalid order: ${orderId}`
      );
    });

    it('should maintain trace context throughout the payment flow', async () => {
      // 这个测试验证 traceId 在整个支付流程中保持一致
      const orderId = 'order-trace-test';
      const amount = 2000;

      // 我们无法直接访问内部的 logger，但可以通过 RequestContext 验证
      let traceId: string | undefined;

      // 通过模拟 RequestContext 来捕获 traceId
      const originalRunWith = RequestContext.runWith;
      RequestContext.runWith = (id: string, callback: () => any) => {
        traceId = id;
        return originalRunWith.call(RequestContext, id, callback);
      };

      try {
        await paymentFlow.processPayment(orderId, amount);
        expect(traceId).toBeDefined();
        expect(traceId).toContain(orderId);
      } finally {
        // 恢复原始方法
        RequestContext.runWith = originalRunWith;
      }
    });

    it('should handle small payments without profit sharing', async () => {
      const orderId = 'order-67890';
      const amount = 500; // 小于1000，不需要分账

      const result = await paymentFlow.processPayment(orderId, amount);

      expect(result.success).toBe(true);
      expect(result.orderId).toBe(orderId);
    });
  });
});
