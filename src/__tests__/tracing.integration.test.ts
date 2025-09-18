import { RequestContext } from '../utils/request-context';
import { Logger } from '../utils/logger';

describe('Tracing Integration', () => {
  describe('RequestContext with Logger', () => {
    it('should maintain traceId across async operations', async () => {
      const traceId = 'integration-test-trace-id';

      await RequestContext.runWith(traceId, async () => {
        const logger = RequestContext.getLogger()!;
        expect(logger.getTraceId()).toBe(traceId);

        // 模拟异步操作
        await new Promise(resolve => setTimeout(resolve, 10));

        // 验证 traceId 仍然可用
        const loggerAfterAsync = RequestContext.getLogger()!;
        expect(loggerAfterAsync.getTraceId()).toBe(traceId);

        // 记录日志并验证 traceId
        logger.info('Test log message');
      });
    });

    it('should create different traceIds for different requests', async () => {
      const traceId1 = 'trace-id-1';
      const traceId2 = 'trace-id-2';

      let logger1: Logger | undefined;
      let logger2: Logger | undefined;

      // 第一个请求上下文
      await RequestContext.runWith(traceId1, async () => {
        logger1 = RequestContext.getLogger()!;
      });

      // 第二个请求上下文
      await RequestContext.runWith(traceId2, async () => {
        logger2 = RequestContext.getLogger()!;
      });

      // 验证两个 logger 实例有不同的 traceId
      expect(logger1).toBeDefined();
      expect(logger2).toBeDefined();
      expect(logger1!.getTraceId()).toBe(traceId1);
      expect(logger2!.getTraceId()).toBe(traceId2);
    });

    it('should handle nested async operations', async () => {
      const traceId = 'nested-test-trace-id';

      await RequestContext.runWith(traceId, async () => {
        const logger = RequestContext.getLogger()!;
        expect(logger.getTraceId()).toBe(traceId);

        // 嵌套的异步操作
        await Promise.all([
          new Promise(resolve => setTimeout(resolve, 5)),
          new Promise(resolve => setTimeout(resolve, 10)),
          (async () => {
            await new Promise(resolve => setTimeout(resolve, 2));
            const nestedLogger = RequestContext.getLogger()!;
            expect(nestedLogger.getTraceId()).toBe(traceId);
          })(),
        ]);

        // 验证 traceId 仍然可用
        const loggerAfterNested = RequestContext.getLogger()!;
        expect(loggerAfterNested.getTraceId()).toBe(traceId);
      });
    });
  });
});
