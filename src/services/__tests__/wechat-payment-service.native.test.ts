import WechatPaymentService from '../wechat-payment-service';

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

// Mock the WechatPayHelper
jest.mock('../../utils/wechat-pay-helper', () => {
  return {
    WechatPayHelper: jest.fn().mockImplementation(() => {
      return {
        createNativeOrder: jest.fn().mockResolvedValue({
          code_url: 'weixin://wxpay/bizpayurl?pr=example123',
        }),
        createJsapiOrder: jest.fn(),
      };
    }),
  };
});

// Mock setInterval to prevent test timeouts
jest.useFakeTimers();

describe('WechatPaymentService - Native Payment', () => {
  let wechatPaymentService: WechatPaymentService;
  const mockContainer = {
    resolve: jest.fn().mockReturnValue({
      error: jest.fn(),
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

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    wechatPaymentService = new WechatPaymentService(
      mockContainer as any,
      mockOptions
    );
  });

  afterEach(() => {
    // Clear all timers to prevent test timeouts
    jest.useRealTimers();
  });

  describe('initiatePayment - Native', () => {
    it('should initiate a native payment successfully', async () => {
      const input = {
        amount: 10000,
        currency_code: 'CNY',
        data: {
          id: 'session123', // 添加必需的 id 字段
          sub_mchid: 'test-sub-mchid',
          payment_description: 'Test Payment',
          trade_type: 'NATIVE',
        },
      };

      const result = await wechatPaymentService.initiatePayment(input);

      expect(result).toEqual({
        id: 'session123', // 更新为正确的 id
        data: {
          code_url: 'weixin://wxpay/bizpayurl?pr=example123',
          out_trade_no: 'session123', // 更新为正确的 out_trade_no
          amount: { total: 10000, currency: 'CNY' },
          profit_sharing: false,
        },
        status: 'pending',
      });
    });

    it('should throw error when sub_mchid is missing for service provider model', async () => {
      const input = {
        amount: 10000,
        currency_code: 'CNY',
        data: {
          id: 'session123', // 添加必需的 id 字段
          payment_description: 'Test Payment',
          trade_type: 'NATIVE',
        },
      };

      await expect(wechatPaymentService.initiatePayment(input)).rejects.toThrow(
        'sub_mchid is required for service provider model.'
      );
    });
  });
});
