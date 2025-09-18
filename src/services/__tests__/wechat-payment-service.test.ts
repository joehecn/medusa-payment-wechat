import WechatPaymentService from '../wechat-payment-service';
import { WechatPayHelper } from '../../utils/wechat-pay-helper';

// Mock the dependencies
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

describe('WechatPaymentService', () => {
  const mockContainer: any = {
    resolve: jest.fn().mockReturnValue({
      error: jest.fn(),
      info: jest.fn(),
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

  // Add service variable to fix lint errors
  let wechatPaymentService: WechatPaymentService;

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
    jest.useFakeTimers();

    // Mock WechatPayHelper constructor
    (WechatPayHelper as jest.Mock).mockImplementation(
      () => mockWechatPayHelper
    );

    // Initialize service for tests
    wechatPaymentService = new WechatPaymentService(mockContainer, mockOptions);
  });

  afterEach(() => {
    // Clear all timers to prevent test timeouts
    jest.useRealTimers();
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);

      expect(WechatPayHelper).toHaveBeenCalledWith({
        ...mockOptions,
        platformPercentage: mockOptions.platform_fee_percentage,
      });
      expect(service).toBeDefined();
    });
  });

  describe('identifier', () => {
    it('should return correct identifier', () => {
      expect(WechatPaymentService.identifier).toBe('wechat-payment');
    });
  });

  describe('initiatePayment', () => {
    it('should throw error when sub_mchid is missing', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          id: 'session123', // 添加必需的 id 字段
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'sub_mchid is required for service provider model.'
      );
    });

    it('should throw error when openid is missing for JSAPI payment', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123456', // 使用有效长度的 sub_mchid
          id: 'session123', // 添加必需的 id 字段
          trade_type: 'JSAPI',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'openid is required for JSAPI payment.'
      );
    });

    // Enhanced input validation tests
    it('should throw error when amount is zero or negative', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 0,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123',
          id: 'session123',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'Amount must be greater than 0'
      );

      const negativeInput: any = {
        amount: -100,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123',
          id: 'session123',
        },
      };

      await expect(service.initiatePayment(negativeInput)).rejects.toThrow(
        'Amount must be greater than 0'
      );
    });

    it('should throw error for unsupported currency', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'USD',
        data: {
          sub_mchid: 'sub123',
          id: 'session123',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'Only CNY currency is supported'
      );
    });

    it('should throw error when session id is missing or invalid', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'Session ID is required'
      );

      const emptyIdInput: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123',
          id: '',
        },
      };

      await expect(service.initiatePayment(emptyIdInput)).rejects.toThrow(
        'Session ID is required'
      );
    });

    it('should throw error for invalid trade type', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123456', // 使用有效长度的sub_mchid
          id: 'session123',
          trade_type: 'INVALID_TYPE',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'Trade type must be either NATIVE or JSAPI'
      );
    });

    it('should throw error when amount exceeds maximum limit', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 10000000000, // 100亿分 = 1亿元，超过微信支付限额
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123',
          id: 'session123',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'Amount exceeds maximum limit of 100000000 fen'
      );
    });

    it('should validate sub_mchid format', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: '123', // 太短
          id: 'session123',
        },
      };

      await expect(service.initiatePayment(input)).rejects.toThrow(
        'Invalid sub_mchid format'
      );
    });

    it('should create native order successfully', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123456', // 使用有效长度的 sub_mchid
          id: 'session123',
          payment_description: 'Test Order',
        },
      };
      const mockResult = { code: 'SUCCESS', out_trade_no: 'trade123' };

      mockWechatPayHelper.createNativeOrder.mockResolvedValue(mockResult);

      const result = await service.initiatePayment(input);

      expect(mockWechatPayHelper.createNativeOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          appid: 'test-appid',
          mchid: 'test-mchid',
          sub_mchid: 'sub123456',
          description: 'Test Order',
          out_trade_no: 'session123',
          amount: { total: 1000, currency: 'CNY' },
          notify_url: 'https://test.example.com/wechat-payment/webhook',
          profit_sharing: false,
        })
      );
      expect(result).toEqual({
        id: 'session123',
        data: {
          code: 'SUCCESS',
          out_trade_no: 'session123', // This comes from orderData.out_trade_no, not mockResult
          amount: { total: 1000, currency: 'CNY' },
          profit_sharing: false,
        },
        status: 'pending',
      });
    });

    it('should create JSAPI order successfully', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123456', // 使用有效长度的 sub_mchid
          id: 'session123',
          payment_description: 'Test Order',
          trade_type: 'JSAPI',
          openid: 'user_openid',
        },
      };
      const mockResult = { code: 'SUCCESS', out_trade_no: 'trade123' };

      mockWechatPayHelper.createJsapiOrder.mockResolvedValue(mockResult);

      const result = await service.initiatePayment(input);

      expect(mockWechatPayHelper.createJsapiOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          appid: 'test-appid',
          mchid: 'test-mchid',
          sub_mchid: 'sub123456',
          description: 'Test Order',
          out_trade_no: 'session123',
          amount: { total: 1000, currency: 'CNY' },
          notify_url: 'https://test.example.com/wechat-payment/webhook',
          profit_sharing: false,
          payer: { sub_openid: 'user_openid' },
        })
      );
      expect(result).toEqual({
        id: 'session123',
        data: {
          code: 'SUCCESS',
          out_trade_no: 'session123', // This comes from orderData.out_trade_no, not mockResult
          amount: { total: 1000, currency: 'CNY' },
          profit_sharing: false,
        },
        status: 'pending',
      });
    });

    it('should handle errors and throw MedusaError', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123456', // 使用有效长度的 sub_mchid
          id: 'session123', // 添加必需的 id 字段
        },
      };
      const errorMessage = 'Network error';

      mockWechatPayHelper.createNativeOrder.mockRejectedValue(
        new Error(errorMessage)
      );

      await expect(service.initiatePayment(input)).rejects.toThrow(
        `Payment initiation failed: ${errorMessage}`
      );
    });

    it('should throw INVALID_DATA on specific business error from WeChat', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 1000,
        currency_code: 'CNY',
        data: {
          sub_mchid: 'sub123456', // 使用有效长度的 sub_mchid
          id: 'session123', // 添加必需的 id 字段
        },
      };
      const wechatError = new Error('Invalid parameter') as any;
      wechatError.code = 'INVALID_REQUEST'; // Simulate a specific error code

      mockWechatPayHelper.createNativeOrder.mockRejectedValue(wechatError);

      // We expect a specific MedusaError type, not a generic one
      await expect(service.initiatePayment(input)).rejects.toThrow(
        expect.objectContaining({
          type: 'invalid_data',
        })
      );
    });
  });

  describe('retrievePayment', () => {
    it('should return object with id', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = { data: { out_trade_no: 'test123' } };

      // Mock the queryOrder method to return empty result
      mockWechatPayHelper.queryOrder.mockResolvedValue({});

      const result = await service.retrievePayment(input);

      expect(result).toHaveProperty('id');
    });
  });

  describe('capturePayment', () => {
    it('should set captured flag to true', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { test: 'data' },
      };

      const result = await service.capturePayment(input);

      expect(result).toEqual({
        test: 'data',
        captured: true,
      });
    });
  });

  describe('refundPayment', () => {
    it('should call createRefund and return empty object on success', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 100,
        data: {
          out_trade_no: 'trade123',
          amount: { total: 1000, currency: 'CNY' },
        },
      };

      mockWechatPayHelper.createRefund.mockResolvedValue({ code: 'SUCCESS' });

      const result = await service.refundPayment(input);

      expect(mockWechatPayHelper.createRefund).toHaveBeenCalled();
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('code', 'SUCCESS');
    });

    // Enhanced refund validation tests
    it('should throw error when refund amount is zero or negative', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 0,
        data: {
          out_trade_no: 'trade123',
          amount: { total: 1000, currency: 'CNY' },
        },
      };

      await expect(service.refundPayment(input)).rejects.toThrow(
        'Refund amount must be greater than 0'
      );
    });

    it('should throw error when refund amount exceeds original amount', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 2000,
        data: {
          out_trade_no: 'trade123',
          amount: { total: 1000, currency: 'CNY' },
        },
      };

      await expect(service.refundPayment(input)).rejects.toThrow(
        'Refund amount cannot exceed original payment amount'
      );
    });

    it('should throw error when original payment data is missing', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 100,
        data: null, // 使用 null 代替空对象
      };

      await expect(service.refundPayment(input)).rejects.toThrow(
        'Original payment data is required for refund'
      );
    });

    it('should throw error when out_trade_no is missing', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 100,
        data: {
          amount: { total: 1000, currency: 'CNY' },
        },
      };

      await expect(service.refundPayment(input)).rejects.toThrow(
        'Original payment transaction number is required'
      );
    });

    it('should throw NOT_ALLOWED on specific business error', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 100,
        data: {
          out_trade_no: 'trade123',
          amount: { total: 1000, currency: 'CNY' },
        },
      };
      const wechatError = new Error('User account abnormal') as any;
      wechatError.code = 'USER_ACCOUNT_ABNORMAL';

      mockWechatPayHelper.createRefund.mockRejectedValue(wechatError);

      await expect(service.refundPayment(input)).rejects.toThrow(
        expect.objectContaining({
          type: 'not_allowed',
        })
      );
    });

    it('should throw UNEXPECTED_STATE on generic error', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        amount: 100,
        data: {
          out_trade_no: 'trade123',
          amount: { total: 1000, currency: 'CNY' },
        },
      };
      const genericError = new Error('Network error');

      mockWechatPayHelper.createRefund.mockRejectedValue(genericError);

      await expect(service.refundPayment(input)).rejects.toThrow(
        expect.objectContaining({
          type: 'unexpected_state',
        })
      );
    });
  });

  describe('cancelPayment', () => {
    it('should call closeOrder and return combined result', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const mockResult = { code: 'SUCCESS' };

      mockWechatPayHelper.closeOrder.mockResolvedValue(mockResult);

      const result = await service.cancelPayment(input);

      expect(mockWechatPayHelper.closeOrder).toHaveBeenCalledWith(
        'test-mchid',
        'trade123'
      );
      expect(result).toEqual({
        out_trade_no: 'trade123',
        ...mockResult,
      });
    });

    it('should handle errors and throw MedusaError', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const errorMessage = 'Network error';

      mockWechatPayHelper.closeOrder.mockRejectedValue(new Error(errorMessage));

      await expect(service.cancelPayment(input)).rejects.toThrow(
        `Cancel payment failed: ${errorMessage}`
      );
    });

    it('should throw NOT_ALLOWED on specific business error from WeChat', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const wechatError = new Error('Order already closed') as any;
      wechatError.code = 'ORDER_CLOSED'; // Simulate a specific business error

      mockWechatPayHelper.closeOrder.mockRejectedValue(wechatError);

      await expect(service.cancelPayment(input)).rejects.toThrow(
        expect.objectContaining({
          type: 'not_allowed',
        })
      );
    });
  });

  describe('deletePayment', () => {
    it('should return empty object', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {};

      const result = await service.deletePayment(input);

      expect(result).toEqual({});
    });
  });

  describe('getPaymentStatus', () => {
    it('should return AUTHORIZED status for successful payment', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const mockResult = { trade_state: 'SUCCESS' };

      mockWechatPayHelper.queryOrder.mockResolvedValue(mockResult);

      const result = await service.getPaymentStatus(input);

      expect(mockWechatPayHelper.queryOrder).toHaveBeenCalledWith(
        'test-mchid',
        {
          out_trade_no: 'trade123',
        }
      );
      expect(result).toEqual({
        status: 'authorized',
        data: { out_trade_no: 'trade123' },
      });
    });

    it('should return CANCELED status for refunded payment', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const mockResult = { trade_state: 'REFUND' };

      mockWechatPayHelper.queryOrder.mockResolvedValue(mockResult);

      const result = await service.getPaymentStatus(input);

      expect(result).toEqual({
        status: 'canceled',
        data: { out_trade_no: 'trade123' },
      });
    });

    it('should return PENDING status for not paid payment', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const mockResult = { trade_state: 'NOTPAY' };

      mockWechatPayHelper.queryOrder.mockResolvedValue(mockResult);

      const result = await service.getPaymentStatus(input);

      expect(result).toEqual({
        status: 'pending',
        data: { out_trade_no: 'trade123' },
      });
    });

    it('should return PENDING status for default case', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const mockResult = { trade_state: 'UNKNOWN_STATE' };

      mockWechatPayHelper.queryOrder.mockResolvedValue(mockResult);

      const result = await service.getPaymentStatus(input);

      expect(result).toEqual({
        status: 'pending',
        data: { out_trade_no: 'trade123' },
      });
    });

    it('should return ERROR status for closed payment', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const mockResult = { trade_state: 'CLOSED' };

      mockWechatPayHelper.queryOrder.mockResolvedValue(mockResult);

      const result = await service.getPaymentStatus(input);

      expect(result).toEqual({
        status: 'error',
        data: { out_trade_no: 'trade123' },
      });
    });

    it('should return ERROR status when query fails', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { out_trade_no: 'trade123' },
      };
      const errorMessage = 'Network error';

      mockWechatPayHelper.queryOrder.mockRejectedValue(new Error(errorMessage));

      const result = await service.getPaymentStatus(input);

      expect(result).toEqual({
        status: 'error',
        data: { out_trade_no: 'trade123' },
      });
    });
  });

  describe('getWebhookActionAndData', () => {
    it('should process successful transaction webhook', async () => {
      // The new, correct mock structure that includes the `decrypted` field
      const mockNotification = {
        event_type: 'TRANSACTION.SUCCESS',
        resource: {
          decrypted: {
            // <-- This matches the new implementation
            out_trade_no: 'test-session-id',
            amount: { total: 1000 },
          },
        },
      };

      // Mock the helper method to return the correct structure
      (wechatPaymentService as any).wechatPayHelper_.verifySignature = jest
        .fn()
        .mockReturnValue(mockNotification);

      const result = await wechatPaymentService.getWebhookActionAndData({
        headers: {},
        rawData: JSON.stringify({}), // rawData is verified inside the mock, so content doesn't matter here
      } as any);

      expect(result.action).toBe('authorized');
      expect(result.data?.session_id).toBe('test-session-id');
      expect(result.data?.amount).toBe(1000);
    });

    it('should handle unsupported webhook events', async () => {
      const mockNotification = {
        event_type: 'OTHER.EVENT',
        resource: {
          ciphertext: {},
        },
      };

      // Mock the helper method
      (wechatPaymentService as any).wechatPayHelper_.verifySignature = jest
        .fn()
        .mockReturnValue(mockNotification);

      const result = await wechatPaymentService.getWebhookActionAndData({
        data: {},
        headers: {},
        rawData: JSON.stringify({}),
      });

      expect(result.action).toBe('not_supported');
    });

    it('should handle webhook processing errors', async () => {
      // Extract the mock implementation to reduce nesting
      const createErrorMock = () => {
        throw new Error('Webhook verification failed');
      };

      // Mock the helper method to throw an error
      (wechatPaymentService as any).wechatPayHelper_.verifySignature = jest
        .fn()
        .mockImplementation(createErrorMock);

      await expect(
        wechatPaymentService.getWebhookActionAndData({
          data: {},
          headers: {},
          rawData: JSON.stringify({}),
        })
      ).rejects.toThrow(
        'Webhook processing failed: Webhook verification failed'
      );
    });
  });

  describe('authorizePayment', () => {
    it('should authorize payment successfully', async () => {
      const mockPaymentSession = {
        id: 'test-session-id',
        data: {
          out_trade_no: 'test-out-trade-no',
        },
      };

      // Mock getPaymentStatus to return AUTHORIZED status
      jest.spyOn(wechatPaymentService, 'getPaymentStatus').mockResolvedValue({
        status: 'authorized' as any,
        data: mockPaymentSession.data,
      });

      const result = await wechatPaymentService.authorizePayment(
        mockPaymentSession as any
      );

      expect(result.status).toBe('authorized');
      expect(result.data).toEqual(mockPaymentSession.data);
    });

    it('should handle authorization errors', async () => {
      const mockPaymentSession = {
        id: 'test-session-id',
        data: {},
      };

      // Mock getPaymentStatus to throw an error
      jest
        .spyOn(wechatPaymentService, 'getPaymentStatus')
        .mockRejectedValue(new Error('Authorization failed'));

      await expect(
        wechatPaymentService.authorizePayment(mockPaymentSession as any)
      ).rejects.toThrow('Authorize payment failed: Authorization failed');
    });
  });

  describe('updatePayment', () => {
    it('should return combined data', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const input: any = {
        data: { existing: 'data', new: 'value' },
      };

      const result = await service.updatePayment(input);

      expect(result).toEqual({
        existing: 'data',
        new: 'value',
      });
    });

    // it('should handle errors and throw MedusaError', async () => {
    //   const service = new WechatPaymentService(mockContainer, mockOptions);
    //   const input: any = {};
    //   const errorMessage = 'Network error';

    //   // Override the method to simulate an error
    //   service.updatePayment = jest.fn().mockRejectedValue(new Error(errorMessage));

    //   await expect(service.updatePayment(input)).rejects.toThrow(
    //     `Update payment failed: ${errorMessage}`
    //   );
    // });
  });

  describe('handlePlatformProfitSharing', () => {
    it('should call platformProfitSharing with correct parameters', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const order: any = {
        payments: [
          {
            amount: 10000,
            data: {
              transaction_id: 'tx123',
              sub_mchid: 'sub123',
            },
          },
        ],
      };
      const receivers: any[] = [
        { type: 'PERSONAL_OPENID', account: 'openid1', amount: 3000 },
      ];
      const mockResult = { code: 'SUCCESS' };

      mockWechatPayHelper.platformProfitSharing.mockResolvedValue(mockResult);

      const result = await service.handlePlatformProfitSharing(
        order,
        receivers
      );

      expect(mockWechatPayHelper.platformProfitSharing).toHaveBeenCalledWith(
        'tx123',
        10000,
        'sub123',
        'test-mchid',
        receivers
      );
      expect(result).toEqual(mockResult);
    });

    it('should throw error when transaction_id is missing', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const order: any = {
        payments: [
          {
            amount: 10000,
            data: {
              sub_mchid: 'sub123',
            },
          },
        ],
      };
      const receivers: any[] = [];

      await expect(
        service.handlePlatformProfitSharing(order, receivers)
      ).rejects.toThrow('Payment data is missing transaction_id or sub_mchid');
    });

    it('should throw error when sub_mchid is missing', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const order: any = {
        payments: [
          {
            amount: 10000,
            data: {
              transaction_id: 'tx123',
            },
          },
        ],
      };
      const receivers: any[] = [];

      await expect(
        service.handlePlatformProfitSharing(order, receivers)
      ).rejects.toThrow('Payment data is missing transaction_id or sub_mchid');
    });

    it('should handle errors and throw MedusaError', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const order: any = {
        payments: [
          {
            amount: 10000,
            data: {
              transaction_id: 'tx123',
              sub_mchid: 'sub123',
            },
          },
        ],
      };
      const receivers: any[] = [];
      const errorMessage = 'Network error';

      mockWechatPayHelper.platformProfitSharing.mockRejectedValue(
        new Error(errorMessage)
      );

      await expect(
        service.handlePlatformProfitSharing(order, receivers)
      ).rejects.toThrow(`Platform profit sharing failed: ${errorMessage}`);
    });

    it('should throw INVALID_DATA on specific business error from WeChat', async () => {
      const service = new WechatPaymentService(mockContainer, mockOptions);
      const order: any = {
        payments: [
          {
            amount: 10000,
            data: {
              transaction_id: 'tx123',
              sub_mchid: 'sub123',
            },
          },
        ],
      };
      const receivers: any[] = [];
      const wechatError = new Error('Abnormal account status') as any;
      wechatError.code = 'ACCOUNT_ABNORMAL';

      mockWechatPayHelper.platformProfitSharing.mockRejectedValue(wechatError);

      await expect(
        service.handlePlatformProfitSharing(order, receivers)
      ).rejects.toThrow(
        expect.objectContaining({
          type: 'invalid_data',
        })
      );
    });
  });
});
