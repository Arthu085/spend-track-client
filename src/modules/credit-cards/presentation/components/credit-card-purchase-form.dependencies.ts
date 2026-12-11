import type { Subject } from '@/modules/authorization/domain/ability.schema';

export const creditCardPurchaseFormDependencies: readonly Subject[] = [
  'TRANSACTION_CATEGORY',
];
