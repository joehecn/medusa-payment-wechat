import { WechatPayHelper } from '../wechat-pay-helper';
import fs from 'fs';
import WechatPay from 'wechatpay-node-v3';

// Mock the dependencies
jest.mock('fs');
jest.mock('wechatpay-node-v3');

describe('WechatPayHelper', () => {
  const mockConfig = {
    appid: 'test-appid',
    mchid: 'test-mchid',
    publicKeyPath: '/path/to/public/key',
    privateKeyPath: '/path/to/private/key',
    v3key: 'test-v3key',
  };

  const mockWechatPayConstructor = () => {
    return {
      verifySign: jest.fn(),
      decipher_gcm: jest.fn(),
    };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (fs.readFileSync as jest.Mock).mockReturnValue('mock-key-content');
    (WechatPay as unknown as jest.Mock).mockImplementation(
      mockWechatPayConstructor
    );
  });

  describe('verifySignature', () => {
    let helper: WechatPayHelper;
    let wechatPayInstance: any;

    beforeEach(() => {
      helper = new WechatPayHelper(mockConfig);
      wechatPayInstance = (helper as any).wechatPay;
    });

    const mockHeaders = {
      'wechatpay-timestamp': '1234567890',
      'wechatpay-nonce': 'abc-nonce',
      'wechatpay-serial': 'abc-serial',
      'wechatpay-signature': 'abc-signature',
    };
    const mockBody = JSON.stringify({
      resource: {
        ciphertext: 'encrypted-data',
        associated_data: 'aes-ad',
        nonce: 'aes-nonce',
      },
    });

    it('should throw error if signature verification fails', () => {
      wechatPayInstance.verifySign.mockReturnValue(false);

      expect(() => {
        helper.verifySignature(mockHeaders, mockBody);
      }).toThrow('WeChat Pay webhook signature verification failed.');
    });

    it('should call verifySign and decipher_gcm and return parsed body with decrypted data', () => {
      const mockDecryptedData = { out_trade_no: 'real-trade-no' };
      wechatPayInstance.verifySign.mockReturnValue(true);
      wechatPayInstance.decipher_gcm.mockReturnValue(mockDecryptedData);

      const result = helper.verifySignature(mockHeaders, mockBody);

      // 1. Assert verifySign was called correctly
      expect(wechatPayInstance.verifySign).toHaveBeenCalledWith({
        timestamp: mockHeaders['wechatpay-timestamp'],
        nonce: mockHeaders['wechatpay-nonce'],
        body: mockBody,
        serial: mockHeaders['wechatpay-serial'],
        signature: mockHeaders['wechatpay-signature'],
      });

      // 2. Assert decipher_gcm was called correctly
      const resource = JSON.parse(mockBody).resource;
      expect(wechatPayInstance.decipher_gcm).toHaveBeenCalledWith(
        resource.ciphertext,
        resource.associated_data,
        resource.nonce
      );

      // 3. Assert the final result is correct
      expect(result.resource.decrypted).toEqual(mockDecryptedData);
    });

    it('should throw error if resource is missing in body', () => {
      wechatPayInstance.verifySign.mockReturnValue(true);
      const invalidBody = JSON.stringify({ message: 'no resource' });
      expect(() => {
        helper.verifySignature(mockHeaders, invalidBody);
      }).toThrow('Invalid webhook payload: missing resource or ciphertext.');
    });
  });
});
