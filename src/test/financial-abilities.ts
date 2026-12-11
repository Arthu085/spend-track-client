import type {
  Ability,
  Subject,
} from '@/modules/authorization/domain/ability.schema';

export const financialSubjects = [
  'ACCOUNT',
  'TRANSACTION',
  'TRANSACTION_CATEGORY',
  'RECURRENCE',
  'CREDIT_CARD',
  'INVESTMENT',
  'BUDGET',
  'DASHBOARD',
] as const;

const actions = ['CREATE', 'READ', 'UPDATE', 'DELETE'] as const;

export const financialAbilities: Ability[] = financialSubjects.flatMap(
  (subject) => actions.map((action) => ({ action, subject })),
);

export const financialAbilitiesWithout = (
  ...removed: readonly (Ability | Subject)[]
): Ability[] =>
  financialAbilities.filter(
    (ability) =>
      !removed.some((entry) =>
        typeof entry === 'string'
          ? entry === ability.subject
          : entry.action === ability.action &&
            entry.subject === ability.subject,
      ),
  );
