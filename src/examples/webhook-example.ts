import { RequestContext } from '../utils/request-context';
import { Logger } from '../utils/logger';

/**
 * Webhook 处理示例
 * 展示如何在 Webhook 入口处设置请求上下文
 */
export async function handleWechatPayWebhook(req: any, res: any) {
  // 从请求头中获取 trace_id，如果没有则生成一个新的
  const traceId = req.headers['x-trace-id'] || 'webhook-' + Date.now();

  // 在请求上下文中运行 Webhook 处理逻辑
  return RequestContext.runWith(traceId, async () => {
    // 获取上下文中的 logger
    const logger = RequestContext.getLogger()!;

    logger.info('Processing WeChat Pay webhook', {
      traceId,
      eventType: req.headers['wechatpay-signature'],
      timestamp: req.headers['wechatpay-timestamp'],
    });

    try {
      // 这里是实际的 Webhook 处理逻辑
      // 例如：验证签名、解析数据、处理业务逻辑等
      const result = await processWebhookData(req.body, logger);

      logger.info('WeChat Pay webhook processed successfully', {
        traceId,
        result,
      });

      res.status(200).json({ success: true });
    } catch (error) {
      logger.error('Failed to process WeChat Pay webhook', {
        traceId,
        error: (error as Error).message,
        stack: (error as Error).stack,
      });

      res.status(500).json({ error: 'Internal server error' });
    }
  });
}

/**
 * 处理 Webhook 数据的示例函数
 * @param data Webhook 数据
 * @param logger Logger 实例
 * @returns 处理结果
 */
async function processWebhookData(data: any, logger: Logger) {
  logger.info('Processing webhook data', { data });

  // 模拟一些处理逻辑
  await new Promise(resolve => setTimeout(resolve, 100));

  return { processed: true, data };
}
