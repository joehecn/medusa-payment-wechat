import { RequestContext } from '../utils/request-context';

/**
 * 请求上下文中间件
 * 用于在 HTTP 请求入口处创建请求上下文
 */
export function requestContextMiddleware(req: any, res: any, next: any) {
  const traceId = generateTraceId();
  RequestContext.runWith(traceId, () => {
    // 将 traceId 添加到响应头中，便于调试
    res.setHeader('X-Trace-Id', traceId);
    next();
  });
}

/**
 * 生成唯一的 trace_id
 * @returns 唯一的 trace_id
 */
function generateTraceId(): string {
  return 'trace-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}
