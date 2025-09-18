import reconciliationJob from '../reconciliation-job';

// 创建一个模拟的 Logger 类，用于测试
class MockLogger {
  info = jest.fn();
  error = jest.fn();
  warn = jest.fn();
}

describe('ReconciliationJob - Improved Logging', () => {
  const mockContainer: any = {
    resolve: jest.fn(),
  };

  const mockOrderService = {
    list: jest.fn(),
    update: jest.fn(),
  };

  const mockPaymentService = {
    getPaymentStatus: jest.fn(),
    capturePayment: jest.fn(),
  };

  let mockLogger: MockLogger;

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();

    // 创建新的 mockLogger 实例
    mockLogger = new MockLogger();

    // Setup container resolution mocks
    mockContainer.resolve.mockImplementation((token: string) => {
      switch (token) {
        case 'orderService':
          return mockOrderService;
        case 'wechat-payment':
          return mockPaymentService;
        case 'logger':
          return mockLogger;
        default:
          return {};
      }
    });
  });

  describe('reconciliationJob', () => {
    it('should use Logger instead of console.error for error logging', async () => {
      const mockPendingOrders = [
        {
          id: 'order1',
          payments: [
            {
              id: 'payment1',
              provider_id: 'wechat-payment',
              data: { out_trade_no: 'trade123' },
              status: 'pending',
            },
          ],
        },
      ];

      mockOrderService.list.mockResolvedValue(mockPendingOrders);

      // Mock the getPaymentStatus to return SUCCESS
      mockPaymentService.getPaymentStatus.mockResolvedValue({
        status: 'authorized',
      });

      // Mock the capturePayment method to throw an error
      const errorMessage = 'Capture failed';
      mockPaymentService.capturePayment.mockRejectedValue(
        new Error(errorMessage)
      );

      await reconciliationJob(mockContainer);

      // 验证使用了 Logger 而不是 console.error
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to capture payment payment1'),
        expect.objectContaining({
          error: errorMessage,
        })
      );
    });

    it('should include trace context in log messages', async () => {
      const mockPendingOrders = [
        {
          id: 'order1',
          payments: [
            {
              id: 'payment1',
              provider_id: 'wechat-payment',
              data: { out_trade_no: 'trade123' },
              status: 'pending',
            },
          ],
        },
      ];

      mockOrderService.list.mockResolvedValue(mockPendingOrders);

      // Mock the getPaymentStatus to return SUCCESS
      mockPaymentService.getPaymentStatus.mockResolvedValue({
        status: 'authorized',
      });

      // Mock the capturePayment method to throw an error
      const errorMessage = 'Capture failed';
      mockPaymentService.capturePayment.mockRejectedValue(
        new Error(errorMessage)
      );

      await reconciliationJob(mockContainer);

      // 验证日志包含了相关的上下文信息
      // 验证 updatePaymentStatus 中的错误日志包含了支付ID和错误信息
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to capture payment payment1'),
        expect.objectContaining({
          paymentId: 'payment1',
          error: errorMessage,
        })
      );
    });
  });
});
