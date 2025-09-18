import { RequestContext } from '../request-context';
import { Logger } from '../logger';

describe('RequestContext', () => {
  describe('runWith', () => {
    it('should run callback with traceId in context', () => {
      const traceId = 'test-trace-id';
      let capturedTraceId: string | undefined;

      RequestContext.runWith(traceId, () => {
        capturedTraceId = RequestContext.getTraceId();
      });

      expect(capturedTraceId).toBe(traceId);
    });

    it('should return the result of the callback', () => {
      const traceId = 'test-trace-id';
      const result = RequestContext.runWith(traceId, () => {
        return 'test-result';
      });

      expect(result).toBe('test-result');
    });

    it('should handle nested contexts', () => {
      const outerTraceId = 'outer-trace-id';
      const innerTraceId = 'inner-trace-id';

      RequestContext.runWith(outerTraceId, () => {
        expect(RequestContext.getTraceId()).toBe(outerTraceId);

        RequestContext.runWith(innerTraceId, () => {
          expect(RequestContext.getTraceId()).toBe(innerTraceId);
        });

        // 验证回到外层上下文
        expect(RequestContext.getTraceId()).toBe(outerTraceId);
      });
    });
  });

  describe('getTraceId', () => {
    it('should return undefined when not in context', () => {
      const traceId = RequestContext.getTraceId();
      expect(traceId).toBeUndefined();
    });

    it('should return traceId when in context', () => {
      const traceId = 'test-trace-id';
      RequestContext.runWith(traceId, () => {
        expect(RequestContext.getTraceId()).toBe(traceId);
      });
    });
  });

  describe('getLogger', () => {
    it('should return undefined when not in context', () => {
      const logger = RequestContext.getLogger();
      expect(logger).toBeUndefined();
    });

    it('should create and return a logger with traceId when in context', () => {
      const traceId = 'test-trace-id';
      RequestContext.runWith(traceId, () => {
        const logger = RequestContext.getLogger();
        expect(logger).toBeInstanceOf(Logger);
        expect(logger?.getTraceId()).toBe(traceId);
      });
    });

    it('should return the same logger instance on subsequent calls', () => {
      const traceId = 'test-trace-id';
      RequestContext.runWith(traceId, () => {
        const logger1 = RequestContext.getLogger();
        const logger2 = RequestContext.getLogger();
        expect(logger1).toBe(logger2);
      });
    });

    it('should create loggers with different traceIds for different contexts', () => {
      const traceId1 = 'trace-id-1';
      const traceId2 = 'trace-id-2';

      let logger1: Logger | undefined;
      let logger2: Logger | undefined;

      RequestContext.runWith(traceId1, () => {
        logger1 = RequestContext.getLogger();
      });

      RequestContext.runWith(traceId2, () => {
        logger2 = RequestContext.getLogger();
      });

      expect(logger1).toBeDefined();
      expect(logger2).toBeDefined();
      expect(logger1!.getTraceId()).toBe(traceId1);
      expect(logger2!.getTraceId()).toBe(traceId2);
    });
  });

  describe('setLogger', () => {
    it('should set and retrieve a custom logger', () => {
      const traceId = 'test-trace-id';
      const customLogger = new Logger('custom-trace-id');

      RequestContext.runWith(traceId, () => {
        RequestContext.setLogger(customLogger);
        const logger = RequestContext.getLogger();
        expect(logger).toBe(customLogger);
        expect(logger?.getTraceId()).toBe('custom-trace-id');
      });
    });

    it('should not set logger when not in context', () => {
      // This should not throw an error
      const customLogger = new Logger('custom-trace-id');
      expect(() => RequestContext.setLogger(customLogger)).not.toThrow();
    });
  });

  describe('async operations', () => {
    it('should maintain context across async operations', async () => {
      const traceId = 'async-test-trace-id';
      let capturedTraceId: string | undefined;

      await RequestContext.runWith(traceId, async () => {
        // 模拟异步操作
        await new Promise(resolve => setTimeout(resolve, 1));
        capturedTraceId = RequestContext.getTraceId();
      });

      expect(capturedTraceId).toBe(traceId);
    });

    it('should maintain context across Promise chains', async () => {
      const traceId = 'promise-chain-trace-id';

      await RequestContext.runWith(traceId, async () => {
        const result = await Promise.resolve()
          .then(() => {
            return RequestContext.getTraceId();
          })
          .then(traceId => {
            return traceId;
          });

        expect(result).toBe(traceId);
      });
    });
  });
});
