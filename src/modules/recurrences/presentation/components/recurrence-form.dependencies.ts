import type { Subject } from '@/modules/authorization/domain/ability.schema';

export const recurrenceFormDependencies: readonly Subject[] = [
  'ACCOUNT',
  'TRANSACTION_CATEGORY',
];
