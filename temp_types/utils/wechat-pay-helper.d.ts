interface WechatPayHelperConfig {
    appid: string;
    mchid: string;
    publicKeyPath: string;
    privateKeyPath: string;
    v3key: string;
    platformPercentage?: number;
}
export declare class WechatPayHelper {
    private wechatPay;
    private platformPercentage;
    private appid;
    constructor(config: WechatPayHelperConfig);
    createNativeOrder(orderData: any): Promise<any>;
    createJsapiOrder(orderData: any): Promise<any>;
    queryOrder(mchid: string, queryData: {
        transaction_id?: string;
        out_trade_no?: string;
    }): Promise<any>;
    closeOrder(mchid: string, outTradeNo: string): Promise<any>;
    createRefund(refundData: any): Promise<any>;
    verifySignature(headers: any, body: string | Buffer): any;
    platformProfitSharing(transactionId: string, totalAmount: number, subMchid: string, platformMchid: string, receivers: any[]): Promise<any>;
    setPlatformPercentage(percentage: number): void;
}
export {};
