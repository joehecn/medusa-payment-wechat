import { EventBusTypes } from '@medusajs/types';
import WechatPaymentService from '../services/wechat-payment-service';
declare class ProfitSharingSubscriber {
    protected readonly orderService_: any;
    protected readonly wechatPaymentService_: WechatPaymentService;
    constructor({ eventBusService, orderService, 'wechat-payment': wechatPaymentService, }: {
        eventBusService: EventBusTypes.IEventBusModuleService;
        orderService: any;
        'wechat-payment': WechatPaymentService;
    });
    handlePaymentCaptured: (data: any) => Promise<void>;
}
export default ProfitSharingSubscriber;
