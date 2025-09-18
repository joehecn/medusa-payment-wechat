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

describe('WechatPaymentService - Webhook Security', () => {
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

  const validWebhookData = {
    id: 'EV-2018022511223320873',
    create_time: '2018-06-08T10:34:56+08:00',
    resource_type: 'encrypt-resource',
    event_type: 'TRANSACTION.SUCCESS',
    summary: '支付成功',
    resource: {
      original_type: 'transaction',
      algorithm: 'AEAD_AES_256_GCM',
      ciphertext: 'encrypted_data',
      associated_data: 'transaction',
      nonce: 'random_nonce',
    },
  };

  const validHeaders = {
    'wechatpay-timestamp': '1234567890',
    'wechatpay-nonce': 'random_nonce',
    'wechatpay-signature': 'valid_signature',
    'wechatpay-serial': 'certificate_serial',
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

  describe('Timestamp Validation', () => {
    it('should reject webhook with expired timestamp', async () => {
      // Green phase: Test actual functionality
      const expiredTimestamp = String(Math.floor(Date.now() / 1000) - 600); // 10 minutes ago
      const headersWithExpiredTimestamp = {
        ...validHeaders,
        'wechatpay-timestamp': expiredTimestamp,
      };

      const result = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        headersWithExpiredTimestamp
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Webhook timestamp expired');
    });

    it('should reject webhook with future timestamp', async () => {
      // Green phase: Test actual functionality
      const futureTimestamp = String(Math.floor(Date.now() / 1000) + 600); // 10 minutes in future
      const headersWithFutureTimestamp = {
        ...validHeaders,
        'wechatpay-timestamp': futureTimestamp,
      };

      const result = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        headersWithFutureTimestamp
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Webhook timestamp is too far in the future');
    });

    it('should accept webhook with valid timestamp', async () => {
      // Green phase: Test actual functionality
      const validTimestamp = String(Math.floor(Date.now() / 1000) - 30); // 30 seconds ago
      const headersWithValidTimestamp = {
        ...validHeaders,
        'wechatpay-timestamp': validTimestamp,
      };

      // Mock successful signature validation
      mockWechatPayHelper.verifySignature.mockReturnValue(true);

      const result = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        headersWithValidTimestamp
      );

      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });
  });

  describe('Replay Attack Protection', () => {
    it('should reject duplicate webhook nonce within time window', async () => {
      // Green phase: Test actual functionality
      const nonce = 'duplicate_nonce';
      const headersWithDuplicateNonce = {
        ...validHeaders,
        'wechatpay-nonce': nonce,
        'wechatpay-timestamp': String(Math.floor(Date.now() / 1000)),
      };

      // Mock successful signature validation
      mockWechatPayHelper.verifySignature.mockReturnValue(true);

      // First request should succeed
      const firstResult = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        headersWithDuplicateNonce
      );
      expect(firstResult.isValid).toBe(true);

      // Second request with same nonce should fail
      const secondResult = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        headersWithDuplicateNonce
      );

      expect(secondResult.isValid).toBe(false);
      expect(secondResult.error).toBe('Duplicate webhook nonce detected');
    });

    it('should allow reuse of nonce after time window expires', async () => {
      // Green phase: Test actual functionality
      const nonce = 'reusable_nonce';

      // Mock time progression
      const originalNow = Date.now;
      let currentTime = Date.now();
      Date.now = jest.fn().mockReturnValue(currentTime);

      try {
        const initialHeaders = {
          ...validHeaders,
          'wechatpay-nonce': nonce,
          'wechatpay-timestamp': String(Math.floor(currentTime / 1000)),
        };

        // Mock successful signature validation
        mockWechatPayHelper.verifySignature.mockReturnValue(true);

        // First request
        const firstResult = await service.validateWebhookSecurity(
          JSON.stringify(validWebhookData),
          initialHeaders
        );
        expect(firstResult.isValid).toBe(true);

        // Advance time beyond nonce TTL (assume 5 minutes)
        currentTime += 6 * 60 * 1000; // 6 minutes later
        (Date.now as jest.Mock).mockReturnValue(currentTime);

        const laterHeaders = {
          ...validHeaders,
          'wechatpay-nonce': nonce,
          'wechatpay-timestamp': String(Math.floor(currentTime / 1000)),
        };

        // Second request should succeed after time window
        const secondResult = await service.validateWebhookSecurity(
          JSON.stringify(validWebhookData),
          laterHeaders
        );
        expect(secondResult.isValid).toBe(true);
      } finally {
        // Restore original Date.now
        Date.now = originalNow;
      }
    });
  });

  describe('Request Size Limits', () => {
    it('should reject webhook with oversized payload', async () => {
      // Green phase: Test actual functionality
      const oversizedPayload = JSON.stringify({
        ...validWebhookData,
        large_data: 'x'.repeat(1024 * 1024), // 1MB of data
      });

      const result = await service.validateWebhookSecurity(
        oversizedPayload,
        validHeaders
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Webhook payload too large');
    });

    it('should accept webhook with normal payload size', async () => {
      // Green phase: Test actual functionality
      const normalPayload = JSON.stringify(validWebhookData);

      // Use current timestamp for valid timing
      const currentHeaders = {
        ...validHeaders,
        'wechatpay-timestamp': String(Math.floor(Date.now() / 1000)),
      };

      // Mock successful signature validation
      mockWechatPayHelper.verifySignature.mockReturnValue(true);

      const result = await service.validateWebhookSecurity(
        normalPayload,
        currentHeaders
      );

      expect(result.isValid).toBe(true);
      expect(result.error).toBeUndefined();
    });
  });

  describe('Header Validation', () => {
    it('should reject webhook with missing required headers', async () => {
      // Green phase: Test actual functionality
      const incompleteHeaders = {
        'wechatpay-timestamp': validHeaders['wechatpay-timestamp'],
        'wechatpay-nonce': validHeaders['wechatpay-nonce'],
        // Missing signature and serial
      };

      const result = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        incompleteHeaders
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Missing required webhook headers');
    });

    it('should reject webhook with malformed headers', async () => {
      // Green phase: Test actual functionality
      const malformedHeaders = {
        ...validHeaders,
        'wechatpay-timestamp': 'invalid_timestamp',
      };

      const result = await service.validateWebhookSecurity(
        JSON.stringify(validWebhookData),
        malformedHeaders
      );

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Invalid webhook headers format');
    });
  });

  describe('Rate Limiting', () => {
    it('should apply rate limiting to webhook requests', async () => {
      // Green phase: Test actual functionality
      const headers = {
        ...validHeaders,
        'wechatpay-timestamp': String(Math.floor(Date.now() / 1000)),
      };

      // Mock successful signature validation
      mockWechatPayHelper.verifySignature.mockReturnValue(true);

      // Send multiple requests rapidly (more than rate limit)
      const promises = [];
      for (let i = 0; i < 15; i++) {
        // Exceeds the limit of 10
        promises.push(
          service.validateWebhookSecurity(
            JSON.stringify({ ...validWebhookData, id: `webhook_${i}` }),
            { ...headers, 'wechatpay-nonce': `nonce_${i}` }
          )
        );
      }

      const results = await Promise.all(promises);

      // Some requests should be rate limited
      const isRateLimited = (r: any) =>
        !r.isValid && r.error === 'Webhook rate limit exceeded';
      const rateLimitedResults = results.filter(isRateLimited);

      expect(rateLimitedResults.length).toBeGreaterThan(0);
    });
  });
});
