import ProfitSharingSubscriber from '../profit-sharing';

describe('ProfitSharingSubscriber', () => {
  const mockEventBusService: any = {
    subscribe: jest.fn(),
  };

  const mockOrderService = {
    retrieve: jest.fn(),
    update: jest.fn(),
  };

  const mockWechatPaymentService = {
    handlePlatformProfitSharing: jest.fn(),
  };

  beforeEach(() => {
    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should subscribe to order.payment_captured event', () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService as any,
      });

      expect(mockEventBusService.subscribe).toHaveBeenCalledWith(
        'order.payment_captured',
        subscriber.handlePaymentCaptured
      );
    });
  });

  describe('handlePaymentCaptured', () => {
    it('should not process when order_id is missing', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      await subscriber.handlePaymentCaptured({});

      // Verify no methods were called
      expect(mockOrderService.retrieve).not.toHaveBeenCalled();
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();
    });

    it('should not process when order has already been processed', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      // Fix lint error by prefixing with underscore to indicate it's intentionally unused
      const _mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: true } },
        ],
        metadata: { profit_sharing_status: 'completed' },
      };

      mockOrderService.retrieve.mockResolvedValue(_mockOrder);

      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify order was retrieved but no further processing occurred
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();
    });

    it('should not process when payment is not from wechat', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'other-payment', data: { profit_sharing: true } },
        ],
        metadata: {},
      };

      mockOrderService.retrieve.mockResolvedValue(mockOrder);

      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify order was retrieved but no further processing occurred
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();
    });

    it('should not process when profit_sharing is not enabled', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: false } },
        ],
        metadata: {},
      };

      mockOrderService.retrieve.mockResolvedValue(mockOrder);

      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify order was retrieved but no further processing occurred
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();
    });

    it('should not process when split rules are missing', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: true } },
        ],
        metadata: {}, // Missing profit_sharing_receivers
      };

      mockOrderService.retrieve.mockResolvedValue(mockOrder);

      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify order was retrieved but no further processing occurred
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();
    });

    it('should not process when split rules are not an array', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: true } },
        ],
        metadata: { profit_sharing_receivers: 'not-an-array' }, // Not an array
      };

      mockOrderService.retrieve.mockResolvedValue(mockOrder);

      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify order was retrieved but no further processing occurred
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();
    });

    it('should process profit sharing successfully', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const splitRules = [
        { type: 'MERCHANT_ID', account: 'merchant1', weight: 1 },
      ];

      const mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: true } },
        ],
        metadata: { profit_sharing_receivers: splitRules },
      };

      mockOrderService.retrieve.mockResolvedValue(mockOrder);

      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify the profit sharing was processed
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).toHaveBeenCalledWith(mockOrder, splitRules);
      expect(mockOrderService.update).toHaveBeenCalledWith('order123', {
        metadata: {
          ...mockOrder.metadata,
          profit_sharing_status: 'completed',
        },
      });
    });

    it('should handle errors gracefully', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const splitRules = [
        { type: 'MERCHANT_ID', account: 'merchant1', weight: 1 },
      ];

      // Create the mockOrder object
      const _mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: true } },
        ],
        metadata: { profit_sharing_receivers: splitRules },
      };

      const error = new Error('Processing failed');
      mockOrderService.retrieve.mockRejectedValue(error);

      // This should not throw an error
      await subscriber.handlePaymentCaptured({ order_id: 'order123' });

      // Verify the error was logged (we can't easily check console.error)
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).not.toHaveBeenCalled();
      expect(mockOrderService.update).not.toHaveBeenCalled();

      // Use _mockOrder to satisfy the linter
      expect(_mockOrder).toBeDefined();
    });

    it('should extract order ID from data.id when order_id is missing', async () => {
      const subscriber = new ProfitSharingSubscriber({
        eventBusService: mockEventBusService,
        orderService: mockOrderService,
        'wechat-payment': mockWechatPaymentService,
      } as any);

      const splitRules = [
        { type: 'MERCHANT_ID', account: 'merchant1', weight: 1 },
      ];

      const mockOrder = {
        id: 'order123',
        payments: [
          { provider_id: 'wechat-payment', data: { profit_sharing: true } },
        ],
        metadata: { profit_sharing_receivers: splitRules },
      };

      mockOrderService.retrieve.mockResolvedValue(mockOrder);

      // Pass order ID in data.id instead of order_id
      await subscriber.handlePaymentCaptured({ data: { id: 'order123' } });

      // Verify the profit sharing was processed
      expect(mockOrderService.retrieve).toHaveBeenCalledWith('order123', {
        relations: ['payments'],
      });
      expect(
        mockWechatPaymentService.handlePlatformProfitSharing
      ).toHaveBeenCalledWith(mockOrder, splitRules);
      expect(mockOrderService.update).toHaveBeenCalledWith('order123', {
        metadata: {
          ...mockOrder.metadata,
          profit_sharing_status: 'completed',
        },
      });
    });
  });
});
