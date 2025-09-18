import { MedusaContainer } from '@medusajs/framework/types';

/**
 * Reconciliation job that checks pending orders against WeChat Pay to ensure
 * local and remote data consistency. This solves the "dropped order" problem
 * where a user pays but the system fails to update the order status due to
 * unexpected issues.
 *
 * @param container - The Medusa dependency container
 */
async function reconciliationJob(container: MedusaContainer) {
  const logger = container.resolve('logger');
  const orderService: any = container.resolve('orderService');
  const wechatPaymentService: any = container.resolve('wechat-payment');

  try {
    logger.info('Starting reconciliation job for pending WeChat Pay orders');

    // Get all pending orders with WeChat Pay payments
    const pendingOrders = await getPendingWeChatPayOrders(orderService);

    logger.info(`Found ${pendingOrders.length} pending orders to reconcile`);

    // Process each pending order
    for (const order of pendingOrders) {
      await processOrder(order, wechatPaymentService, logger);
    }

    logger.info('Reconciliation job completed successfully');
  } catch (error: any) {
    logger.error(`Reconciliation job failed: ${error.message}`);
    throw error;
  }
}

/**
 * Get all pending orders with WeChat Pay payments
 * @param orderService - The order service
 * @returns Array of pending orders
 */
async function getPendingWeChatPayOrders(orderService: any) {
  return await orderService.list(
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
}

/**
 * Process a single order
 * @param order - The order to process
 * @param wechatPaymentService - The WeChat payment service
 * @param logger - The logger instance
 */
async function processOrder(
  order: any,
  wechatPaymentService: any,
  logger: any
) {
  try {
    // Skip orders without payments
    if (!hasPayments(order)) {
      logger.info(`Order ${order.id} has no payments, skipping`);
      return;
    }

    logger.info(
      `Processing order ${order.id} with ${order.payments.length} payments`
    );

    // Process each WeChat Pay payment for the order
    for (const payment of order.payments) {
      await processPayment(payment, wechatPaymentService, logger);
    }
  } catch (error: any) {
    logger.error(`Error processing order ${order.id}: ${error.message}`);
  }
}

/**
 * Process a single payment
 * @param payment - The payment to process
 * @param wechatPaymentService - The WeChat payment service
 * @param logger - The logger instance
 */
async function processPayment(
  payment: any,
  wechatPaymentService: any,
  logger: any
) {
  // Skip non-WeChat Pay payments
  if (!isWeChatPayPayment(payment)) {
    logger.info(`Payment ${payment.id} is not WeChat Pay, skipping`);
    return;
  }

  // Skip payments without out_trade_no
  if (!hasOutTradeNo(payment)) {
    logger.warn(`Payment ${payment.id} missing out_trade_no, skipping`);
    return;
  }

  logger.info(
    `Reconciling payment ${payment.id} with out_trade_no ${payment.data.out_trade_no}`
  );

  try {
    // Query WeChat Pay for the order status
    const remoteStatus = await queryWeChatPayOrderStatus(
      wechatPaymentService,
      payment.data.out_trade_no,
      logger
    );

    // Compare with local status and update if needed
    await handlePaymentStatusComparison(
      payment,
      remoteStatus,
      wechatPaymentService,
      logger
    );
  } catch (error: any) {
    logger.error(`Error processing payment ${payment.id}: ${error.message}`);
  }
}

/**
 * Handle payment status comparison and update if needed
 * @param payment - The payment to check
 * @param remoteStatus - The WeChat Pay status
 * @param wechatPaymentService - The WeChat payment service
 * @param logger - The logger instance
 */
async function handlePaymentStatusComparison(
  payment: any,
  remoteStatus: string | null,
  wechatPaymentService: any,
  logger: any
) {
  logger.info(
    `Payment ${payment.id} local status: ${payment.status}, remote status: ${remoteStatus}`
  );

  // Update only if the payment is successful on WeChat's side but still pending locally
  if (remoteStatus === 'authorized' && payment.status === 'pending') {
    logger.info(
      `Updating payment ${payment.id} status from pending to authorized`
    );
    await updatePaymentStatus(wechatPaymentService, payment, logger);
  }
}

/**
 * Check if order has payments
 * @param order - The order to check
 * @returns True if order has payments
 */
function hasPayments(order: any): boolean {
  return order.payments && order.payments.length > 0;
}

/**
 * Check if payment is WeChat Pay
 * @param payment - The payment to check
 * @returns True if payment is WeChat Pay
 */
function isWeChatPayPayment(payment: any): boolean {
  return payment.provider_id === 'wechat-payment';
}

/**
 * Check if payment has out_trade_no
 * @param payment - The payment to check
 * @returns True if payment has out_trade_no
 */
function hasOutTradeNo(payment: any): boolean {
  return payment.data?.out_trade_no !== undefined;
}

/**
 * Query WeChat Pay for order status
 * @param wechatPaymentService - The WeChat payment service
 * @param outTradeNo - The out trade number
 * @param logger - The logger instance
 * @returns The payment status or null if not found
 */
async function queryWeChatPayOrderStatus(
  wechatPaymentService: any,
  outTradeNo: string,
  logger: any
): Promise<string | null> {
  try {
    const input = {
      data: {
        out_trade_no: outTradeNo,
      },
    };

    // Call the getPaymentStatus method which will query WeChat Pay and return a mapped status
    const result = await wechatPaymentService.getPaymentStatus(input);

    return result.status;
  } catch (error: any) {
    logger.error(
      `Error querying WeChat Pay status for out_trade_no ${outTradeNo}: ${error.message}`
    );
    return null;
  }
}

/**
 * Update payment status in Medusa
 * @param wechatPaymentService - The WeChat payment service
 * @param payment - The payment object
 */
async function updatePaymentStatus(
  wechatPaymentService: any,
  payment: any,
  logger: any
) {
  // This will update the payment status and trigger the order.payment_captured event
  try {
    await wechatPaymentService.capturePayment({
      data: payment.data,
      id: payment.id,
    });
  } catch (error: any) {
    logger.error(`Failed to capture payment ${payment.id}: ${error.message}`, {
      paymentId: payment.id,
      error: error.message,
    });
    throw error;
  }
}

// Configuration for the scheduled job
const config = {
  name: 'wechat-pay-reconciliation-job',
  // Run every hour (adjust as needed)
  schedule: '0 * * * *',
};

export { reconciliationJob as default, config };
