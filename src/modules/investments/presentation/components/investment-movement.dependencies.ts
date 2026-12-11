import type { Subject } from '@/modules/authorization/domain/ability.schema';

export const investmentMovementDependencies: readonly Subject[] = ['ACCOUNT'];
