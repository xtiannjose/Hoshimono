// Public interface of the pricing module (docs/03-ARCHITECTURE.md section 3).
// Every total in the Cart, Checkout and on the Order comes from priceCart,
// which is pure. The module also owns Promotions and Vouchers (ADR 0015)
// and the Senior and PWD Discount's weekly cap (ADR 0026).
export { MAX_LINE_QUANTITY, priceCart } from "./internal/price-cart";
export {
  chargedLine,
  priceFinal,
  receiptBreakdown,
  type PickedLine,
} from "./internal/price-final";
export type {
  AppliedVoucher,
  PriceContext,
  PricedCart,
  PricedLine,
  PriceLine,
  ZoneFees,
} from "./internal/price-cart";
export { spreadDiscount } from "./internal/discounts";
export {
  DEFAULT_SENIOR_PWD_CAP_CENTS,
  getSeniorPwdCap,
  seniorPwdCapLeft,
  setSeniorPwdCap,
} from "./internal/senior-pwd";
export type { VoucherTerms } from "./internal/discounts";
export { promotedPrice } from "./internal/promotion-price";
export type { PromotedPrice, PromotionRule } from "./internal/promotion-price";
export {
  activePromotions,
  deletePromotion,
  getPromotionForAdmin,
  listPromotionsForAdmin,
  savePromotion,
} from "./internal/promotions";
export type { PromotionInput } from "./internal/promotions";
export {
  checkVoucher,
  createCreditVoucher,
  createRewardVoucher,
  getVoucherForAdmin,
  listCustomerVouchers,
  listVouchersForAdmin,
  redeemVoucher,
  REFERRAL_REWARD_CENTS,
  saveVoucher,
} from "./internal/vouchers";
export type {
  VoucherCheck,
  VoucherInput,
  VoucherRefusal,
} from "./internal/vouchers";
