import dayjs from 'dayjs';
import type { CreditCardPurchaseForm } from '@/modules/credit-cards/domain/credit-card-form.schemas';
import type { InvestmentContributionForm } from '@/modules/investments/domain/investment-form.schemas';
import type { RecurrenceForm } from '@/modules/recurrences/domain/recurrence-form.schemas';
import type { TransactionForm } from '@/modules/transactions/domain/transaction-form.schemas';
import type { SimulatedItem } from './simulation.schema';

export type ItemRegistration =
  | { form: 'PURCHASE'; draft: Partial<CreditCardPurchaseForm> }
  | { form: 'RECURRENCE'; draft: Partial<RecurrenceForm> }
  | { form: 'TRANSACTION'; draft: Partial<TransactionForm> }
  | { form: 'CONTRIBUTION'; draft: Partial<InvestmentContributionForm> };

export const registrationOf = (item: SimulatedItem): ItemRegistration => {
  const { type, description, amount, frequency, creditCardUuid } = item;
  const startDate = dayjs(item.startDate);

  if (type === 'CARD_PURCHASE' || (creditCardUuid && !frequency)) {
    return {
      form: 'PURCHASE',
      draft: {
        cardUuid: creditCardUuid,
        description,
        amount,
        purchaseDate: startDate,
        installmentCount: item.installmentCount ?? 1,
      },
    };
  }

  if (frequency) {
    return {
      form: 'RECURRENCE',
      draft: {
        type: type === 'INVESTMENT' ? 'INVESTMENT_CONTRIBUTION' : type,
        target: creditCardUuid ? 'CREDIT_CARD' : 'ACCOUNT',
        description,
        amount,
        frequency,
        startDate,
        endDate: item.endDate ? dayjs(item.endDate) : undefined,
        creditCardUuid,
      },
    };
  }

  return type === 'INVESTMENT'
    ? {
        form: 'CONTRIBUTION',
        draft: { amount, date: startDate, state: 'PLANNED' },
      }
    : {
        form: 'TRANSACTION',
        draft: { type, description, amount, date: startDate, state: 'PLANNED' },
      };
};
