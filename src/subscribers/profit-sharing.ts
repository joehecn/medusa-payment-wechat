import { EventBusTypes } from '@medusajs/types';
import WechatPaymentService from '../services/wechat-payment-service.js';
import { Logger } from '../utils/logger';

class ProfitSharingSubscriber {
  protected readonly orderService_: any;
  protected readonly wechatPaymentService_: WechatPaymentService;
  protected readonly logger_: Logger;

  constructor({
    eventBusService,
    orderService,
    'wechat-payment': wechatPaymentService,
  }: {
    eventBusService: EventBusTypes.IEventBusModuleService;
    orderService: any;
    'wechat-payment': WechatPaymentService;
  }) {
    this.orderService_ = orderService;
    this.wechatPaymentService_ = wechatPaymentService;
    // 创建一个默认的 logger 实例
    this.logger_ = new Logger();

    eventBusService.subscribe(
      'order.payment_captured',
      this.handlePaymentCaptured
    );
  }

  handlePaymentCaptured = async (data: any) => {
    try {
      await this.processPaymentCapturedEvent(data);
    } catch (error) {
      this.logger_.error('Error handling payment captured event', error);
    }
  };

  private async processPaymentCapturedEvent(data: any) {
    // 从事件数据中获取订单ID
    const orderId = data.order_id || (data.data && data.data.id);

    if (!orderId) {
      this.logger_.warn('No order ID found in payment captured event data');
      return;
    }

    const order = await this.orderService_.retrieve(orderId, {
      relations: ['payments'],
    });

    // 幂等性检查：如果已经处理过分账，则直接返回
    if (this.isProfitSharingAlreadyProcessed(order)) {
      this.logger_.info('Profit sharing already processed for order', {
        orderId,
      });
      return;
    }

    // 处理微信支付分账
    await this.processWeChatPayProfitSharing(order);
  }

  private isProfitSharingAlreadyProcessed(order: any): boolean {
    return order.metadata?.profit_sharing_status === 'completed';
  }

  private async processWeChatPayProfitSharing(order: any) {
    // 1. 确认是微信支付的订单
    const wechatPayment = order.payments.find(
      (p: any) => p.provider_id === 'wechat-payment'
    );

    // 2. 检查是否需要分账：支付方式为微信支付 & 该笔支付被标记为需要分账
    if (!wechatPayment || !wechatPayment.data?.profit_sharing) {
      this.logger_.info('Order does not require profit sharing', {
        orderId: order.id,
      });
      return;
    }

    // 3. 从订单元数据中获取分账规则
    const splitRules = order.metadata?.profit_sharing_receivers as any[];

    this.logger_.info('Processing profit sharing for order', {
      orderId: order.id,
      paymentId: wechatPayment.id,
      hasSplitRules: !!splitRules,
    });

    // 4. 如果存在分账规则，则调用分账方法
    if (splitRules && Array.isArray(splitRules) && splitRules.length > 0) {
      await this.wechatPaymentService_.handlePlatformProfitSharing(
        order,
        splitRules
      );

      // 5. 成功后更新订单元数据，标记为已完成
      await this.orderService_.update(order.id, {
        metadata: {
          ...order.metadata,
          profit_sharing_status: 'completed',
        },
      });

      this.logger_.info('Profit sharing completed for order', {
        orderId: order.id,
      });
    } else {
      this.logger_.info('No split rules found for order', {
        orderId: order.id,
      });
    }
  }
}

export default ProfitSharingSubscriber;
