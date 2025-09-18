import { AsyncLocalStorage } from 'async_hooks';
import { Logger } from './logger';

// 创建异步本地存储来保存请求上下文
const asyncLocalStorage = new AsyncLocalStorage<Map<string, any>>();

/**
 * 请求上下文管理器
 * 用于在异步操作中传递请求上下文信息，如 trace_id
 */
export class RequestContext {
  /**
   * 在请求上下文中运行回调函数
   * @param traceId - 请求的 trace_id
   * @param callback - 要在上下文中运行的回调函数
   * @returns 回调函数的返回值
   */
  static runWith(traceId: string, callback: () => any) {
    const store = new Map<string, any>();
    store.set('traceId', traceId);
    return asyncLocalStorage.run(store, callback);
  }

  /**
   * 获取当前请求的 trace_id
   * @returns trace_id 或 undefined
   */
  static getTraceId(): string | undefined {
    const store = asyncLocalStorage.getStore();
    return store?.get('traceId');
  }

  /**
   * 获取当前请求上下文的 Logger 实例
   * @returns Logger 实例或 undefined
   */
  static getLogger(): Logger | undefined {
    const store = asyncLocalStorage.getStore();
    if (!store) return undefined;

    let logger = store.get('logger');
    if (!logger) {
      const traceId = store.get('traceId');
      logger = new Logger(traceId);
      store.set('logger', logger);
    }
    return logger;
  }

  /**
   * 设置当前请求上下文的 Logger 实例
   * @param logger - Logger 实例
   */
  static setLogger(logger: Logger) {
    const store = asyncLocalStorage.getStore();
    if (store) {
      store.set('logger', logger);
    }
  }
}
