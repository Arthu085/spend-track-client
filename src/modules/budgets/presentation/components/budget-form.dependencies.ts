import type { Subject } from '@/modules/authorization/domain/ability.schema';

export const budgetFormDependencies: readonly Subject[] = [
  'TRANSACTION_CATEGORY',
];
