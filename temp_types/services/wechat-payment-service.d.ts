import { AbstractPaymentProvider } from '@medusajs/utils';
import { InitiatePaymentInput, InitiatePaymentOutput, RetrievePaymentInput, RetrievePaymentOutput, CapturePaymentInput, CapturePaymentOutput, RefundPaymentInput, RefundPaymentOutput, CancelPaymentInput, CancelPaymentOutput, DeletePaymentInput, DeletePaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, ProviderWebhookPayload, WebhookActionResult, AuthorizePaymentInput, AuthorizePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput } from '@medusajs/types';
import { MedusaContainer } from '@medusajs/types';
import { WechatPayHelper } from '../utils/wechat-pay-helper';
interface WechatPaymentOptions {
    appid: string;
    mchid: string;
    publicKeyPath: string;
    privateKeyPath: string;
    v3key: string;
    domain: string;
    platform_fee_percentage?: number;
}
declare class WechatPaymentService extends AbstractPaymentProvider<WechatPaymentOptions> {
    static identifier: string;
    protected wechatPayHelper_: WechatPayHelper;
    protected readonly options_: WechatPaymentOptions;
    protected readonly logger_: any;
    constructor(container: MedusaContainer, options: WechatPaymentOptions);
    initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput>;
    retrievePayment(_: RetrievePaymentInput): Promise<RetrievePaymentOutput>;
    capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput>;
    refundPayment(_: RefundPaymentInput): Promise<RefundPaymentOutput>;
    cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput>;
    deletePayment(_: DeletePaymentInput): Promise<DeletePaymentOutput>;
    getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput>;
    getWebhookActionAndData(data: ProviderWebhookPayload['payload']): Promise<WebhookActionResult>;
    authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput>;
    updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput>;
    handlePlatformProfitSharing(order: any, receivers: any[]): Promise<any>;
}
export default WechatPaymentService;
