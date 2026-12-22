import { CreditCardPurchaseFormModal } from '@/modules/credit-cards/presentation/components/credit-card-purchase-form.modal';
import { InvestmentContributionModal } from '@/modules/investments/presentation/components/investment-contribution.modal';
import { RecurrenceFormModal } from '@/modules/recurrences/presentation/components/recurrence-form.modal';
import { TransactionFormModal } from '@/modules/transactions/presentation/components/transaction-form.modal';
import { registrationOf } from '../../domain/item-registration';
import type { SimulatedItem } from '../../domain/simulation.schema';

interface RegisterItemModalProps {
  open: boolean;
  item: SimulatedItem;
  onRegistered: () => void;
  onClose: () => void;
}

export const RegisterItemModal = ({
  open,
  item,
  onRegistered,
  onClose,
}: RegisterItemModalProps) => {
  const registration = registrationOf(item);
  const props = { open, onCreated: onRegistered, onClose };

  switch (registration.form) {
    case 'PURCHASE':
      return (
        <CreditCardPurchaseFormModal {...props} draft={registration.draft} />
      );
    case 'RECURRENCE':
      return <RecurrenceFormModal {...props} draft={registration.draft} />;
    case 'TRANSACTION':
      return <TransactionFormModal {...props} draft={registration.draft} />;
    case 'CONTRIBUTION':
      return (
        <InvestmentContributionModal {...props} draft={registration.draft} />
      );
  }
};
