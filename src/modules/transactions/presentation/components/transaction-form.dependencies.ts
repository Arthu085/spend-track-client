import type { Subject } from '@/modules/authorization/domain/ability.schema';

export const transactionFormDependencies: readonly Subject[] = [
  'ACCOUNT',
  'TRANSACTION_CATEGORY',
];
