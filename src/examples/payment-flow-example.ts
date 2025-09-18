import { RequestContext } from '../utils/request-context';
import { Logger } from '../utils/logger';

/**
 * 支付流程示例
 * 展示如何在整个支付流程中使用链路追踪
 */
export class PaymentFlowExample {
  private logger: Logger;

  constructor() {
    // 在实际应用中，这个 logger 会从依赖注入容器中获取
    this.logger = new Logger();
  }

  /**
   * 处理支付请求的完整流程
   * @param orderId 订单ID
   * @param amount 支付金额
   */
  async processPayment(orderId: string, amount: number): Promise<any> {
    // 为这个支付请求生成唯一的 traceId
    const traceId = `payment-${orderId}-${Date.now()}`;

    return RequestContext.runWith(traceId, async () => {
      // 获取上下文中的 logger，它会自动包含 traceId
      const logger = RequestContext.getLogger()!;

      logger.info('Starting payment processing', { orderId, amount });

      try {
        // 步骤1: 验证订单
        const orderValid = await this.validateOrder(orderId, logger);
        if (!orderValid) {
          throw new Error(`Invalid order: ${orderId}`);
        }

        // 步骤2: 初始化支付
        const paymentSession = await this.initiatePayment(
          orderId,
          amount,
          logger
        );
        logger.info('Payment session created', {
          orderId,
          paymentId: paymentSession.id,
          outTradeNo: paymentSession.data.out_trade_no,
        });

        // 步骤3: 获取支付状态
        const paymentStatus = await this.checkPaymentStatus(
          paymentSession,
          logger
        );
        logger.info('Payment status checked', {
          orderId,
          status: paymentStatus.status,
        });

        // 步骤4: 处理分账（如果需要）
        if (paymentSession.data.profit_sharing) {
          await this.processProfitSharing(orderId, logger);
        }

        logger.info('Payment processing completed successfully', { orderId });

        return {
          success: true,
          orderId,
          paymentId: paymentSession.id,
          status: paymentStatus.status,
        };
      } catch (error) {
        logger.error('Payment processing failed', {
          orderId,
          error: (error as Error).message,
          stack: (error as Error).stack,
        });

        throw error;
      }
    });
  }

  /**
   * 验证订单
   */
  private async validateOrder(
    orderId: string,
    logger: Logger
  ): Promise<boolean> {
    logger.info('Validating order', { orderId });

    // 模拟订单验证逻辑
    await new Promise(resolve => setTimeout(resolve, 50));

    // 模拟验证结果
    const isValid = orderId.startsWith('order-');
    logger.info('Order validation completed', { orderId, isValid });

    return isValid;
  }

  /**
   * 初始化支付
   */
  private async initiatePayment(
    orderId: string,
    amount: number,
    logger: Logger
  ): Promise<any> {
    logger.info('Initiating payment', { orderId, amount });

    // 模拟支付初始化逻辑
    await new Promise(resolve => setTimeout(resolve, 100));

    // 模拟支付会话数据
    const paymentSession = {
      id: `payment-${orderId}`,
      data: {
        out_trade_no: `trade-${orderId}-${Date.now()}`,
        amount: { total: amount, currency: 'CNY' },
        profit_sharing: amount > 1000, // 大额支付需要分账
      },
      status: 'pending',
    };

    logger.info('Payment initiated', {
      orderId,
      paymentId: paymentSession.id,
      requiresProfitSharing: paymentSession.data.profit_sharing,
    });

    return paymentSession;
  }

  /**
   * 检查支付状态
   */
  private async checkPaymentStatus(
    paymentSession: any,
    logger: Logger
  ): Promise<any> {
    logger.info('Checking payment status', {
      paymentId: paymentSession.id,
      outTradeNo: paymentSession.data.out_trade_no,
    });

    // 模拟支付状态查询逻辑
    await new Promise(resolve => setTimeout(resolve, 80));

    // 模拟支付状态
    const status = {
      status: 'authorized',
      transaction_id: `txn-${Date.now()}`,
    };

    logger.info('Payment status retrieved', {
      paymentId: paymentSession.id,
      status: status.status,
    });

    return status;
  }

  /**
   * 处理分账
   */
  private async processProfitSharing(
    orderId: string,
    logger: Logger
  ): Promise<void> {
    logger.info('Processing profit sharing', { orderId });

    // 模拟分账处理逻辑
    await new Promise(resolve => setTimeout(resolve, 120));

    logger.info('Profit sharing completed', { orderId });
  }
}

// 使用示例
export async function runPaymentFlowExample() {
  const paymentFlow = new PaymentFlowExample();

  try {
    const result = await paymentFlow.processPayment('order-12345', 1500);
    console.log('Payment flow completed:', result);
  } catch (error) {
    console.error('Payment flow failed:', error);
  }
}
