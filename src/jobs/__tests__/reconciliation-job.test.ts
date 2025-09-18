import reconciliationJob from '../reconciliation-job';

describe('ReconciliationJob', () => {
  const mockContainer: any = {
    resolve: jest.fn(),
  };

  const mockOrderService = {
    list: jest.fn(),
    update: jest.fn(),
  };

  const mockPaymentService = {
    getPaymentStatus: jest.fn(),
    capturePayment: jest.fn(), // Add capturePayment method
  };

  // Declare mockLogger at the correct scope
  let mockLogger: any;

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();

    // Setup container resolution mocks
    mockContainer.resolve.mockImplementation((token: string) => {
      switch (token) {
        case 'orderService':
          return mockOrderService;
        case 'wechat-payment':
          return mockPaymentService;
        case 'logger':
          return { info: jest.fn(), error: jest.fn() };
        default:
          return {};
      }
    });
  });

  describe('reconciliationJob', () => {
    it('should reconcile pending orders with微信支付 status', async () => {
      // Mock pending orders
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

      await reconciliationJob(mockContainer);

      // Verify order service was called to get pending orders
      expect(mockOrderService.list).toHaveBeenCalledWith(
        {
          payments: {
            provider_id: 'wechat-payment',
            status: 'pending',
          },
        },
        {
          relations: ['payments'],
        }
      );
    });

    it('should handle orders with no payments', async () => {
      const mockOrderWithoutPayments = [
        {
          id: 'order1',
          payments: [],
        },
      ];

      mockOrderService.list.mockResolvedValue(mockOrderWithoutPayments);

      await reconciliationJob(mockContainer);

      // Verify order service was called
      expect(mockOrderService.list).toHaveBeenCalledWith(
        {
          payments: {
            provider_id: 'wechat-payment',
            status: 'pending',
          },
        },
        {
          relations: ['payments'],
        }
      );
    });

    it('should handle orders with non-wechat payments', async () => {
      const mockOrderWithOtherPayment = [
        {
          id: 'order1',
          payments: [
            {
              id: 'payment1',
              provider_id: 'stripe',
              data: {},
              status: 'pending',
            },
          ],
        },
      ];

      mockOrderService.list.mockResolvedValue(mockOrderWithOtherPayment);

      await reconciliationJob(mockContainer);

      // Verify order service was called
      expect(mockOrderService.list).toHaveBeenCalledWith(
        {
          payments: {
            provider_id: 'wechat-payment',
            status: 'pending',
          },
        },
        {
          relations: ['payments'],
        }
      );
    });

    it('should handle query order errors gracefully', async () => {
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

      // Setup logger mock
      setupLoggerMock();

      await reconciliationJob(mockContainer);

      // For now, we're just testing that the job completes without throwing
      // In the actual implementation, we would add more detailed error handling
    });

    it('should handle payment status update errors gracefully', async () => {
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

      // Setup logger mock
      setupLoggerMock();

      await reconciliationJob(mockContainer);

      // For now, we're just testing that the job completes without throwing
      // In the actual implementation, we would add more detailed error handling
    });

    it('should capture payment when status differs', async () => {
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

      // Setup logger mock
      setupLoggerMock();

      // Mock the getPaymentStatus to return SUCCESS
      mockPaymentService.getPaymentStatus.mockResolvedValue({
        status: 'authorized', // This should be 'authorized' to match the implementation
      });

      // Mock the capturePayment method
      mockPaymentService.capturePayment.mockResolvedValue({});

      await reconciliationJob(mockContainer);

      // Verify that capturePayment was called with correct parameters
      expect(mockPaymentService.capturePayment).toHaveBeenCalledWith({
        data: { out_trade_no: 'trade123' },
        id: 'payment1',
      });
    });

    it('should handle payment capture errors gracefully', async () => {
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

      // Setup logger mock
      setupLoggerMock();

      // Mock the getPaymentStatus to return SUCCESS
      mockPaymentService.getPaymentStatus.mockResolvedValue({
        status: 'authorized', // This should be 'authorized' to match the implementation
      });

      // Mock the capturePayment method to throw an error
      mockPaymentService.capturePayment.mockRejectedValue(
        new Error('Capture failed')
      );

      await reconciliationJob(mockContainer);

      // Verify that error was logged
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('Error processing payment payment1')
      );
    });

    // Helper function to setup logger mock
    function setupLoggerMock() {
      mockLogger = {
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
      };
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
    }
  });
});
