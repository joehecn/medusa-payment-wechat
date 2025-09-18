import WechatPaymentService from './services/wechat-payment-service.js';
import { Module } from '@medusajs/framework/utils';

export const WECHAT_PAYMENT_MODULE = 'wechat-payment';

export default Module(WECHAT_PAYMENT_MODULE, {
  service: WechatPaymentService,
});
