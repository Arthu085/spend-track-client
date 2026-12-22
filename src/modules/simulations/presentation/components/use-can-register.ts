import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { creditCardPurchaseFormDependencies } from '@/modules/credit-cards/presentation/components/credit-card-purchase-form.dependencies';
import { investmentMovementDependencies } from '@/modules/investments/presentation/components/investment-movement.dependencies';
import { recurrenceFormDependencies } from '@/modules/recurrences/presentation/components/recurrence-form.dependencies';
import { transactionFormDependencies } from '@/modules/transactions/presentation/components/transaction-form.dependencies';
import { registrationOf } from '../../domain/item-registration';
import type { SimulatedItem } from '../../domain/simulation.schema';

export const useCanRegister = () => {
  const can = useCan();

  return (item: SimulatedItem): boolean => {
    switch (registrationOf(item).form) {
      case 'PURCHASE':
        return can('CREATE', 'CREDIT_CARD', creditCardPurchaseFormDependencies);
      case 'RECURRENCE':
        return (
          can('CREATE', 'RECURRENCE', recurrenceFormDependencies) &&
          (item.type !== 'INVESTMENT' || can('READ', 'INVESTMENT'))
        );
      case 'TRANSACTION':
        return can('CREATE', 'TRANSACTION', transactionFormDependencies);
      case 'CONTRIBUTION':
        return can('CREATE', 'INVESTMENT', investmentMovementDependencies);
    }
  };
};
