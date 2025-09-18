import { randomUUID } from 'crypto';

// 敏感字段列表
const SENSITIVE_FIELDS = ['openid', 'sub_openid', 'account'];

// 检查是否为敏感字段
function isSensitiveField(key: string): boolean {
  return SENSITIVE_FIELDS.includes(key);
}

// 脱敏单个字符串值
function maskStringValue(value: string): string {
  if (value.length > 5) {
    // 保留前3位和后2位，中间用27个*代替
    return (
      value.substring(0, 3) + '*'.repeat(27) + value.substring(value.length - 2)
    );
  } else {
    return '*'.repeat(value.length);
  }
}

// 脱敏单个值
function maskValue(value: any): any {
  if (typeof value === 'string') {
    return maskStringValue(value);
  } else if (typeof value === 'object' && value !== null) {
    return maskSensitiveData(value);
  }
  return value;
}

// 脱敏函数
function maskSensitiveData(data: any): any {
  if (typeof data !== 'object' || data === null) {
    return data;
  }

  const maskedData = Array.isArray(data) ? [...data] : { ...data };

  for (const key in maskedData) {
    if (isSensitiveField(key)) {
      maskedData[key] = maskValue(maskedData[key]);
    } else if (
      typeof maskedData[key] === 'object' &&
      maskedData[key] !== null
    ) {
      maskedData[key] = maskSensitiveData(maskedData[key]);
    }
  }

  return maskedData;
}

// 日志工具类
export class Logger {
  private traceId: string;

  constructor(traceId?: string) {
    this.traceId = traceId || randomUUID();
  }

  getTraceId(): string {
    return this.traceId;
  }

  info(message: string, data?: any): void {
    const logData = {
      trace_id: this.traceId,
      level: 'INFO',
      message,
      timestamp: new Date().toISOString(),
      data: data ? maskSensitiveData(data) : undefined,
    };
    console.info(JSON.stringify(logData));
  }

  error(message: string, error?: any, data?: any): void {
    const logData = {
      trace_id: this.traceId,
      level: 'ERROR',
      message,
      timestamp: new Date().toISOString(),
      error: error
        ? error instanceof Error
          ? error.message
          : String(error)
        : undefined,
      data: data ? maskSensitiveData(data) : undefined,
    };
    console.error(JSON.stringify(logData));
  }

  warn(message: string, data?: any): void {
    const logData = {
      trace_id: this.traceId,
      level: 'WARN',
      message,
      timestamp: new Date().toISOString(),
      data: data ? maskSensitiveData(data) : undefined,
    };
    console.warn(JSON.stringify(logData));
  }

  debug(message: string, data?: any): void {
    const logData = {
      trace_id: this.traceId,
      level: 'DEBUG',
      message,
      timestamp: new Date().toISOString(),
      data: data ? maskSensitiveData(data) : undefined,
    };
    console.debug(JSON.stringify(logData));
  }
}

// 创建全局日志实例的工厂函数
export function createLogger(traceId?: string): Logger {
  return new Logger(traceId);
}

// 中间件函数，用于在请求开始时创建日志实例
export function createRequestLogger(): Logger {
  return new Logger();
}
