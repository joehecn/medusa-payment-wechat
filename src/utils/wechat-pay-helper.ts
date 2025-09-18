import WechatPay from 'wechatpay-node-v3';
import fs from 'fs';

// 定义构造函数选项
interface WechatPayHelperConfig {
  appid: string;
  mchid: string;
  publicKey?: string; // Public key content
  privateKey?: string; // Private key content
  publicKeyPath?: string; // Path to public key
  privateKeyPath?: string; // Path to private key
  v3key: string;
  platformPercentage?: number; // 平台抽成比例，可选
}

export class WechatPayHelper {
  private wechatPay: WechatPay;
  private platformPercentage: number = 0.3; // 默认为30%
  private appid: string;

  constructor(config: WechatPayHelperConfig) {
    const privateKey = this.getKey(config.privateKey, config.privateKeyPath);
    const publicKey = this.getKey(config.publicKey, config.publicKeyPath);

    this.appid = config.appid;
    this.wechatPay = new WechatPay({
      appid: config.appid,
      mchid: config.mchid,
      publicKey: Buffer.from(publicKey),
      privateKey: Buffer.from(privateKey),
      key: config.v3key,
    });

    if (config.platformPercentage !== undefined) {
      this.setPlatformPercentage(config.platformPercentage);
    }
  }

  private getKey(content?: string, path?: string): string {
    if (content) {
      return content;
    }
    if (path) {
      return fs.readFileSync(path, 'utf8');
    }
    throw new Error('Either key content or key path must be provided.');
  }

  // 创建支付订单 (Native)
  async createNativeOrder(orderData: any): Promise<any> {
    return this.wechatPay.transactions_native(orderData);
  }

  // 创建支付订单 (JSAPI)
  async createJsapiOrder(orderData: any): Promise<any> {
    return this.wechatPay.transactions_jsapi(orderData);
  }

  // 查询订单
  async queryOrder(
    mchid: string,
    queryData: { transaction_id?: string; out_trade_no?: string }
  ): Promise<any> {
    // 根据wechatpay-node-v3的API，需要传递具体的参数
    if (queryData.out_trade_no) {
      return this.wechatPay.query({ out_trade_no: queryData.out_trade_no });
    } else if (queryData.transaction_id) {
      return this.wechatPay.query({ transaction_id: queryData.transaction_id });
    } else {
      throw new Error('Either out_trade_no or transaction_id must be provided');
    }
  }

  // 关闭订单
  async closeOrder(mchid: string, outTradeNo: string): Promise<any> {
    return this.wechatPay.close(outTradeNo);
  }

  // 创建退款
  async createRefund(refundData: any): Promise<any> {
    return this.wechatPay.refunds(refundData);
  }

  // 验证Webhook签名并解密
  verifySignature(headers: any, body: string | Buffer): any {
    // 1. 验证签名
    const signatureIsValid = this.wechatPay.verifySign({
      timestamp: headers['wechatpay-timestamp'],
      nonce: headers['wechatpay-nonce'],
      body: body,
      serial: headers['wechatpay-serial'],
      signature: headers['wechatpay-signature'],
    });

    if (!signatureIsValid) {
      throw new Error('WeChat Pay webhook signature verification failed.');
    }

    // 2. 解密
    const parsedBody = JSON.parse(body.toString());
    const resource = parsedBody.resource;
    if (!resource || !resource.ciphertext) {
      throw new Error(
        'Invalid webhook payload: missing resource or ciphertext.'
      );
    }

    const decryptedData = this.wechatPay.decipher_gcm(
      resource.ciphertext,
      resource.associated_data,
      resource.nonce
    );

    // 将解密后的数据附加回原始body结构中，方便上层使用
    parsedBody.resource.decrypted = decryptedData;

    return parsedBody;
  }

  // 服务商分账方法
  async platformProfitSharing(
    transactionId: string,
    totalAmount: number,
    subMchid: string,
    platformMchid: string,
    receivers: any[]
  ): Promise<any> {
    // 计算平台保留金额
    const platformAmount = Math.floor(totalAmount * this.platformPercentage);
    const remainingAmount = totalAmount - platformAmount;

    const orderData: any = {
      appid: this.appid,
      sub_mchid: subMchid,
      transaction_id: transactionId,
      out_order_no: `ps_${Date.now()}`,
      receivers: this.buildReceiversList(
        platformAmount,
        remainingAmount,
        platformMchid,
        receivers
      ),
      unfreeze_unsplit: true,
    };

    // 3. 执行分账
    return this.wechatPay.create_profitsharing_orders(orderData);
  }

  private buildReceiversList(
    platformAmount: number,
    remainingAmount: number,
    platformMchid: string,
    receivers: any[]
  ): any[] {
    const receiversList: any[] = [];

    // 1. 添加平台作为分账接收方
    this.addPlatformReceiver(receiversList, platformAmount, platformMchid);

    // 2. 按比例分配剩余金额给其他接收方
    this.addMerchantReceivers(receiversList, remainingAmount, receivers);

    return receiversList;
  }

  private addPlatformReceiver(
    receivers: any[],
    platformAmount: number,
    platformMchid: string
  ): void {
    if (platformAmount > 0) {
      receivers.push({
        type: 'MERCHANT_ID',
        account: platformMchid,
        amount: platformAmount,
        description: 'Platform service fee',
      });
    }
  }

  private addMerchantReceivers(
    receivers: any[],
    remainingAmount: number,
    merchantReceivers: any[]
  ): void {
    if (
      !merchantReceivers ||
      merchantReceivers.length === 0 ||
      remainingAmount <= 0
    ) {
      return;
    }

    const totalWeight = merchantReceivers.reduce(
      (sum, receiver) => sum + (receiver.weight || 1),
      0
    );

    let allocatedAmount = 0;
    merchantReceivers.forEach((receiver, i) => {
      const amount = this._calculateReceiverAmount(
        { index: i, length: merchantReceivers.length },
        { total: remainingAmount, allocated: allocatedAmount },
        { weight: receiver.weight || 1, totalWeight: totalWeight }
      );

      if (amount > 0) {
        receivers.push(this._createReceiverObject(receiver, amount));
        allocatedAmount += amount;
      }
    });
  }

  private _calculateReceiverAmount(
    receiverInfo: { index: number; length: number },
    amountInfo: { total: number; allocated: number },
    weightInfo: { weight: number; totalWeight: number }
  ): number {
    // Last receiver gets the remainder to avoid precision issues
    if (receiverInfo.index === receiverInfo.length - 1) {
      return amountInfo.total - amountInfo.allocated;
    }
    return Math.floor(
      amountInfo.total * (weightInfo.weight / weightInfo.totalWeight)
    );
  }

  private _createReceiverObject(receiver: any, amount: number): any {
    return {
      type: receiver.type || 'MERCHANT_ID',
      account: receiver.account,
      amount: amount,
      description: receiver.description || 'Merchant settlement',
    };
  }

  // 设置平台保留百分比
  setPlatformPercentage(percentage: number): void {
    if (percentage >= 0 && percentage <= 1) {
      // 接收0到1之间的小数
      this.platformPercentage = percentage;
    } else {
      throw new Error('Platform percentage must be between 0 and 1.');
    }
  }
}
