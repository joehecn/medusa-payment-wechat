import WechatPaymentService from '../wechat-payment-service';
import { WechatPayHelper } from '../../utils/wechat-pay-helper';

// Mock dependencies
jest.mock('@medusajs/types', () => {
  const originalModule = jest.requireActual('@medusajs/types');

  const MockMedusaError = function (type: string, message: string) {
    const err = new Error(message);
    (err as any).type = type;
    err.name = 'MedusaError';
    return err;
  };
  MockMedusaError.Types = {
    UNEXPECTED_STATE: 'unexpected_state',
    INVALID_DATA: 'invalid_data',
    NOT_ALLOWED: 'not_allowed',
    DUPLICATE_ERROR: 'duplicate_error',
  };

  const MockPaymentSessionStatus = {
    AUTHORIZED: 'authorized',
    CANCELED: 'canceled',
    PENDING: 'pending',
    ERROR: 'error',
  };

  return {
    ...originalModule,
    __esModule: true,
    AbstractPaymentProvider: class MockAbstractPaymentProvider {},
    MedusaError: MockMedusaError,
    PaymentSessionStatus: MockPaymentSessionStatus,
  };
});
jest.mock('../../utils/wechat-pay-helper');

// Mock setInterval to prevent test timeouts
jest.useFakeTimers();

describe('WechatPaymentService - Idempotency Protection', () => {
  let service: WechatPaymentService;
  const mockContainer: any = {
    resolve: jest.fn().mockReturnValue({
      error: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    }),
  };

  const mockOptions = {
    appid: 'test-appid',
    mchid: 'test-mchid',
    publicKeyPath: '/path/to/public/key',
    privateKeyPath: '/path/to/private/key',
    v3key: 'test-v3key',
    domain: 'https://test.example.com',
    platform_fee_percentage: 0.3,
  };

  const mockWechatPayHelper = {
    createNativeOrder: jest.fn(),
    createJsapiOrder: jest.fn(),
    queryOrder: jest.fn(),
    closeOrder: jest.fn(),
    createRefund: jest.fn(),
    verifySignature: jest.fn(),
    platformProfitSharing: jest.fn(),
  };

  const validPaymentInput = {
    amount: 1000,
    currency_code: 'CNY',
    data: {
      id: 'test-session-id',
      sub_mchid: 'sub123456',
      trade_type: 'NATIVE',
      payment_description: 'Test payment',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    (WechatPayHelper as jest.Mock).mockImplementation(
      () => mockWechatPayHelper
    );
    service = new WechatPaymentService(mockContainer, mockOptions);
  });

  afterEach(() => {
    // Clear all timers to prevent test timeouts
    jest.useRealTimers();
  });

  describe('Payment Idempotency', () => {
    it('should prevent duplicate payment initiation with same session id', async () => {
      // Red phase: This test should fail initially since idempotency isn't implemented
      const mockResponse = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test123',
        prepay_id: 'prepay_test_123',
      };

      mockWechatPayHelper.createNativeOrder.mockResolvedValue(mockResponse);

      // First payment request should succeed
      const firstResult = await service.initiatePayment(validPaymentInput);
      expect(firstResult.status).toBe('pending');

      // Second payment request with same session id should return cached result
      const secondResult = await service.initiatePayment(validPaymentInput);

      // Should return the same result without calling API again
      expect(secondResult.status).toBe('pending');
      expect(secondResult.data).toEqual(firstResult.data);
      expect(mockWechatPayHelper.createNativeOrder).toHaveBeenCalledTimes(1); // Only called once
    });

    it('should allow new payment after idempotency window expires', async () => {
      // Red phase: This test should fail initially
      const mockResponse1 = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test123',
        prepay_id: 'prepay_test_123',
      };
      const mockResponse2 = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test456',
        prepay_id: 'prepay_test_456',
      };

      mockWechatPayHelper.createNativeOrder
        .mockResolvedValueOnce(mockResponse1)
        .mockResolvedValueOnce(mockResponse2);

      // Mock time progression
      const originalNow = Date.now;
      let currentTime = Date.now();
      Date.now = jest.fn().mockReturnValue(currentTime);

      try {
        // First payment
        const firstResult = await service.initiatePayment(validPaymentInput);
        expect(firstResult.status).toBe('pending');

        // Advance time beyond idempotency window (assume 10 minutes)
        currentTime += 11 * 60 * 1000; // 11 minutes later
        (Date.now as jest.Mock).mockReturnValue(currentTime);

        // Second payment should be allowed and create new order
        const secondResult = await service.initiatePayment(validPaymentInput);
        expect(secondResult.status).toBe('pending');
        expect(mockWechatPayHelper.createNativeOrder).toHaveBeenCalledTimes(2);
      } finally {
        Date.now = originalNow;
      }
    });

    it('should handle different session ids independently', async () => {
      // Red phase: This test should fail initially
      const mockResponse1 = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test123',
        prepay_id: 'prepay_test_123',
      };
      const mockResponse2 = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test456',
        prepay_id: 'prepay_test_456',
      };

      mockWechatPayHelper.createNativeOrder
        .mockResolvedValueOnce(mockResponse1)
        .mockResolvedValueOnce(mockResponse2);

      const input1 = {
        ...validPaymentInput,
        data: { ...validPaymentInput.data, id: 'session-1' },
      };
      const input2 = {
        ...validPaymentInput,
        data: { ...validPaymentInput.data, id: 'session-2' },
      };

      // Both payments should succeed independently
      const result1 = await service.initiatePayment(input1);
      const result2 = await service.initiatePayment(input2);

      expect(result1.status).toBe('pending');
      expect(result2.status).toBe('pending');
      expect(result1.data).not.toEqual(result2.data);
      expect(mockWechatPayHelper.createNativeOrder).toHaveBeenCalledTimes(2);
    });
  });

  describe('Refund Idempotency', () => {
    it('should prevent duplicate refund with same refund id', async () => {
      // Red phase: This test should fail initially
      const mockRefundResponse = {
        refund_id: 'refund_123',
        status: 'SUCCESS',
        amount: { refund: 1000, total: 1000 },
      };

      mockWechatPayHelper.createRefund.mockResolvedValue(mockRefundResponse);

      const refundInput = {
        payment_id: 'payment_123',
        amount: 1000,
        refund_reason: 'Customer request',
        data: { refund_id: 'refund_123', out_trade_no: 'test-session-id' },
      };

      // First refund should succeed
      const firstResult = await service.refundPayment(refundInput);
      expect(firstResult).toBeDefined();

      // Second refund with same refund_id should return cached result
      const secondResult = await service.refundPayment(refundInput);

      expect(secondResult).toBeDefined();
      expect(mockWechatPayHelper.createRefund).toHaveBeenCalledTimes(1);
    });

    it('should handle partial refunds with different refund ids', async () => {
      // Red phase: This test should fail initially
      const mockRefundResponse1 = {
        refund_id: 'refund_123',
        status: 'SUCCESS',
        amount: { refund: 500, total: 1000 },
      };
      const mockRefundResponse2 = {
        refund_id: 'refund_456',
        status: 'SUCCESS',
        amount: { refund: 300, total: 1000 },
      };

      mockWechatPayHelper.createRefund
        .mockResolvedValueOnce(mockRefundResponse1)
        .mockResolvedValueOnce(mockRefundResponse2);

      const refundInput1 = {
        payment_id: 'payment_123',
        amount: 500,
        refund_reason: 'Partial refund 1',
        data: { refund_id: 'refund_123', out_trade_no: 'test-session-id' },
      };
      const refundInput2 = {
        payment_id: 'payment_123',
        amount: 300,
        refund_reason: 'Partial refund 2',
        data: { refund_id: 'refund_456', out_trade_no: 'test-session-id' },
      };

      // Both refunds should succeed independently
      const result1 = await service.refundPayment(refundInput1);
      const result2 = await service.refundPayment(refundInput2);

      expect(result1).toBeDefined();
      expect(result2).toBeDefined();
      // This test is checking that two different refund IDs result in two API calls
      // Since they have different refund IDs, both should go through
      expect(mockWechatPayHelper.createRefund).toHaveBeenCalledTimes(2);
    });
  });

  describe('Query Operation Idempotency', () => {
    it('should cache query results for performance', async () => {
      // Red phase: This test should fail initially
      const mockQueryResponse = {
        trade_state: 'SUCCESS',
        transaction_id: 'wx_transaction_123',
        out_trade_no: 'test-session-id',
        amount: { total: 1000 },
      };

      mockWechatPayHelper.queryOrder.mockResolvedValue(mockQueryResponse);

      const queryInput = {
        payment_id: 'payment_123',
        data: {
          session_id: 'test-session-id',
          out_trade_no: 'test-session-id',
        },
      };

      // First query should call API
      const firstResult = await service.retrievePayment(queryInput);
      expect(firstResult).toBeDefined();

      // Second query within cache window should return cached result
      const secondResult = await service.retrievePayment(queryInput);

      expect(secondResult).toBeDefined();
      expect(mockWechatPayHelper.queryOrder).toHaveBeenCalledTimes(1);
    });

    it('should refresh cache after expiration', async () => {
      // Red phase: This test should fail initially
      const mockQueryResponse1 = {
        trade_state: 'NOTPAY',
        transaction_id: null,
        out_trade_no: 'test-session-id',
        amount: { total: 1000 },
      };
      const mockQueryResponse2 = {
        trade_state: 'SUCCESS',
        transaction_id: 'wx_transaction_123',
        out_trade_no: 'test-session-id',
        amount: { total: 1000 },
      };

      mockWechatPayHelper.queryOrder
        .mockResolvedValueOnce(mockQueryResponse1)
        .mockResolvedValueOnce(mockQueryResponse2);

      // Mock time progression
      const originalNow = Date.now;
      let currentTime = Date.now();
      Date.now = jest.fn().mockReturnValue(currentTime);

      try {
        const queryInput = {
          payment_id: 'payment_123',
          data: {
            session_id: 'test-session-id',
            out_trade_no: 'test-session-id',
          },
        };

        // First query
        const firstResult = await service.retrievePayment(queryInput);
        expect(firstResult).toBeDefined();

        // Advance time beyond cache window (assume 2 minutes)
        currentTime += 3 * 60 * 1000; // 3 minutes later
        (Date.now as jest.Mock).mockReturnValue(currentTime);

        // Second query should refresh cache
        const secondResult = await service.retrievePayment(queryInput);
        expect(secondResult).toBeDefined();
        expect(mockWechatPayHelper.queryOrder).toHaveBeenCalledTimes(2);
      } finally {
        Date.now = originalNow;
      }
    });
  });

  describe('Idempotency Key Management', () => {
    it('should clean up expired idempotency records', async () => {
      // Red phase: This test should fail initially
      const mockResponse = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test123',
        prepay_id: 'prepay_test_123',
      };

      mockWechatPayHelper.createNativeOrder.mockResolvedValue(mockResponse);

      // Mock time progression
      const originalNow = Date.now;
      let currentTime = Date.now();
      Date.now = jest.fn().mockReturnValue(currentTime);

      try {
        // Create multiple payments to test cleanup
        for (let i = 0; i < 5; i++) {
          const input = {
            ...validPaymentInput,
            data: { ...validPaymentInput.data, id: `session-${i}` },
          };
          await service.initiatePayment(input);
        }

        // Advance time to trigger cleanup
        currentTime += 20 * 60 * 1000; // 20 minutes later
        (Date.now as jest.Mock).mockReturnValue(currentTime);

        // New payment should trigger cleanup of expired records
        const newInput = {
          ...validPaymentInput,
          data: { ...validPaymentInput.data, id: 'new-session' },
        };
        await service.initiatePayment(newInput);

        // Verify cleanup occurred (implementation specific - may check internal cache size)
        expect(mockWechatPayHelper.createNativeOrder).toHaveBeenCalledTimes(6);
      } finally {
        Date.now = originalNow;
      }
    });

    it('should handle concurrent requests with same idempotency key', async () => {
      // Red phase: This test should fail initially
      const mockResponse = {
        code_url: 'weixin://wxpay/bizpayurl?pr=test123',
        prepay_id: 'prepay_test_123',
      };

      let callCount = 0;
      const incrementAndResolve = () => {
        callCount++;
        return Promise.resolve(mockResponse);
      };
      mockWechatPayHelper.createNativeOrder.mockImplementation(
        incrementAndResolve
      );

      // Send multiple concurrent requests with same session id
      const createRequest = () => service.initiatePayment(validPaymentInput);
      const promises = [createRequest(), createRequest(), createRequest()];

      const results = await Promise.all(promises);

      // All requests should return same result
      const verifyResult = (result: any) => {
        expect(result.status).toBe('pending');
        expect(result.data).toEqual(results[0].data);
      };
      results.forEach(verifyResult);

      // API should only be called once despite concurrent requests
      expect(callCount).toBe(1);
    });
  });
});
