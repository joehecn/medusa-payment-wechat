import { Logger, createLogger } from '../logger';

// 测试辅助函数
function setupConsoleSpy(method: 'info' | 'error' | 'warn' | 'debug') {
  return jest.spyOn(console, method).mockImplementation(() => {});
}

function createTestLogger(traceId = 'test-trace-id') {
  return createLogger(traceId);
}

function parseLoggedData(callArgs: unknown) {
  return JSON.parse(callArgs as string);
}

// 测试用例辅助函数
function testBasicLog(
  method: 'info' | 'error' | 'warn' | 'debug',
  message: string,
  expectedLevel: string
) {
  const consoleSpy = setupConsoleSpy(method);
  const logger = createTestLogger();

  logger[method](message);

  expect(consoleSpy).toHaveBeenCalledWith(
    expect.stringContaining('test-trace-id')
  );
  expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining(message));
  expect(consoleSpy).toHaveBeenCalledWith(
    expect.stringContaining(expectedLevel)
  );

  return consoleSpy;
}

function testLogWithData(
  method: 'info' | 'error' | 'warn' | 'debug',
  message: string,
  data: any,
  hasError: boolean = false
) {
  const consoleSpy = setupConsoleSpy(method);
  const logger = createTestLogger();

  if (hasError) {
    logger[method](message, new Error('Test error'), data);
  } else if (method === 'error' && data) {
    logger[method](message, undefined, data);
  } else {
    logger[method](message, data);
  }

  const callArgs = consoleSpy.mock.calls[0][0] as string;
  const loggedData = parseLoggedData(callArgs);

  return { loggedData, consoleSpy };
}

// 错误日志测试辅助函数
function testErrorWithObject(message: string, error: Error) {
  const consoleSpy = setupConsoleSpy('error');
  const logger = createTestLogger();

  logger.error(message, error);

  const callArgs = consoleSpy.mock.calls[0][0] as string;
  const loggedData = parseLoggedData(callArgs);

  return { loggedData, consoleSpy };
}

// 敏感数据测试辅助函数
function testSensitiveData(field: string, value: string, expected: string) {
  const { loggedData } = testLogWithData('info', 'Test message', {
    [field]: value,
  });
  expect(loggedData.data[field]).toBe(expected);
}

// 测试 createLogger 功能
function testCreateLogger() {
  it('should create a logger instance with a new trace ID', () => {
    const logger = createLogger();
    expect(logger).toBeInstanceOf(Logger);
    expect(logger.getTraceId()).toBeDefined();
    expect(typeof logger.getTraceId()).toBe('string');
  });

  it('should create a logger instance with a provided trace ID', () => {
    const traceId = 'test-trace-id';
    const logger = createLogger(traceId);
    expect(logger.getTraceId()).toBe(traceId);
  });

  it('should generate unique trace IDs for different loggers', () => {
    const logger1 = createLogger();
    const logger2 = createLogger();
    expect(logger1.getTraceId()).not.toBe(logger2.getTraceId());
  });
}

// 测试 info 日志功能
function testInfoLogging() {
  it('should log info message with trace ID', () => {
    const consoleSpy = testBasicLog('info', 'Test info message', 'INFO');

    // 验证输出是JSON格式
    const callArgs = consoleSpy.mock.calls[0][0];
    expect(() => parseLoggedData(callArgs)).not.toThrow();
  });

  it('should log info message with additional data', () => {
    const { loggedData } = testLogWithData('info', 'Test info message', {
      orderId: '123',
      paymentId: '456',
    });

    expect(loggedData.trace_id).toBe('test-trace-id');
    expect(loggedData.message).toBe('Test info message');
    expect(loggedData.data).toEqual({ orderId: '123', paymentId: '456' });
  });

  it('should include timestamp in log output', () => {
    const consoleSpy = setupConsoleSpy('info');
    const logger = createTestLogger();

    logger.info('Test message');

    const callArgs = consoleSpy.mock.calls[0][0] as string;
    const loggedData = parseLoggedData(callArgs);

    expect(loggedData.timestamp).toBeDefined();
    expect(typeof loggedData.timestamp).toBe('string');
    // 验证是否为 ISO 格式的时间戳
    expect(() => new Date(loggedData.timestamp)).not.toThrow();
  });
}

// 测试 error 日志功能
function testErrorLogging() {
  it('should log error message with trace ID', () => {
    testBasicLog('error', 'Test error message', 'ERROR');
  });

  it('should log error message with error object', () => {
    const error = new Error('Test error');
    const { loggedData } = testErrorWithObject('Test error message', error);

    expect(loggedData.trace_id).toBe('test-trace-id');
    expect(loggedData.message).toBe('Test error message');
    expect(loggedData.error).toBe('Test error');
  });

  it('should log error message with additional data', () => {
    const { loggedData } = testLogWithData(
      'error',
      'Test error message',
      { orderId: '123' },
      false
    );

    expect(loggedData.trace_id).toBe('test-trace-id');
    expect(loggedData.message).toBe('Test error message');
    expect(loggedData.data).toEqual({ orderId: '123' });
  });
}

// 测试 warn 日志功能
function testWarnLogging() {
  it('should log warn message with trace ID', () => {
    testBasicLog('warn', 'Test warn message', 'WARN');
  });

  it('should log warn message with additional data', () => {
    const { loggedData } = testLogWithData('warn', 'Test warn message', {
      orderId: '123',
    });

    expect(loggedData.trace_id).toBe('test-trace-id');
    expect(loggedData.message).toBe('Test warn message');
    expect(loggedData.data).toEqual({ orderId: '123' });
  });
}

// 测试 debug 日志功能
function testDebugLogging() {
  it('should log debug message with trace ID', () => {
    testBasicLog('debug', 'Test debug message', 'DEBUG');
  });

  it('should log debug message with additional data', () => {
    const { loggedData } = testLogWithData('debug', 'Test debug message', {
      orderId: '123',
    });

    expect(loggedData.trace_id).toBe('test-trace-id');
    expect(loggedData.message).toBe('Test debug message');
    expect(loggedData.data).toEqual({ orderId: '123' });
  });
}

// 测试敏感数据脱敏功能
function testSensitiveDataMasking() {
  it('should mask sensitive fields like openid', () => {
    testSensitiveData(
      'openid',
      'o123456789012345678901234567890123',
      'o12***************************23'
    );
  });

  it('should mask sensitive fields like sub_openid', () => {
    testSensitiveData(
      'sub_openid',
      's123456789012345678901234567890123',
      's12***************************23'
    );
  });

  it('should mask sensitive fields in nested objects', () => {
    const { loggedData } = testLogWithData('info', 'Test message', {
      payment: {
        openid: 'o123456789012345678901234567890123',
        amount: 1000,
      },
    });

    expect(loggedData.data.payment.openid).toBe(
      'o12***************************23'
    );
    expect(loggedData.data.payment.amount).toBe(1000);
  });

  it('should handle short sensitive fields', () => {
    const { loggedData } = testLogWithData('info', 'Test message', {
      openid: 'abc',
    });

    expect(loggedData.data.openid).toBe('***');
  });

  it('should handle sensitive fields in arrays', () => {
    const { loggedData } = testLogWithData('info', 'Test message', {
      payments: [
        { openid: 'o123456789012345678901234567890123', amount: 1000 },
        { openid: 'o987654321098765432109876543210987', amount: 2000 },
      ],
    });

    expect(loggedData.data.payments[0].openid).toBe(
      'o12***************************23'
    );
    expect(loggedData.data.payments[0].amount).toBe(1000);
    expect(loggedData.data.payments[1].openid).toBe(
      'o98***************************87'
    );
    expect(loggedData.data.payments[1].amount).toBe(2000);
  });

  it('should not mask non-sensitive fields', () => {
    const { loggedData } = testLogWithData('info', 'Test message', {
      orderId: 'order123',
      amount: 1000,
      description: 'Test payment',
    });

    expect(loggedData.data.orderId).toBe('order123');
    expect(loggedData.data.amount).toBe(1000);
    expect(loggedData.data.description).toBe('Test payment');
  });
}

// 添加新的测试套件
describe('Logger Integration', () => {
  it('should maintain traceId across different log levels', () => {
    const traceId = 'integration-trace-id';
    const logger = createLogger(traceId);

    const infoSpy = setupConsoleSpy('info');
    const errorSpy = setupConsoleSpy('error');
    const warnSpy = setupConsoleSpy('warn');

    logger.info('Info message');
    logger.error('Error message');
    logger.warn('Warn message');

    // 验证所有日志级别都包含相同的 traceId
    const infoCall = infoSpy.mock.calls[0][0] as string;
    const errorCall = errorSpy.mock.calls[0][0] as string;
    const warnCall = warnSpy.mock.calls[0][0] as string;

    const infoData = parseLoggedData(infoCall);
    const errorData = parseLoggedData(errorCall);
    const warnData = parseLoggedData(warnCall);

    expect(infoData.trace_id).toBe(traceId);
    expect(errorData.trace_id).toBe(traceId);
    expect(warnData.trace_id).toBe(traceId);
  });
});

describe('Logger', () => {
  let originalConsole: typeof console;

  beforeAll(() => {
    // 保存原始的console方法
    originalConsole = { ...console };
  });

  afterAll(() => {
    // 恢复原始的console方法
    Object.assign(console, originalConsole);
  });

  beforeEach(() => {
    // 清除所有console方法的mock
    jest.restoreAllMocks();
  });

  describe('createLogger', testCreateLogger);

  describe('info', testInfoLogging);

  describe('error', testErrorLogging);

  describe('warn', testWarnLogging);

  describe('debug', testDebugLogging);

  describe('maskSensitiveData', testSensitiveDataMasking);
});
