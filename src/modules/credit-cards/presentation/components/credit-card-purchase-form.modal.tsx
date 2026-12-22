import { Alert } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { FormModal } from '@/shared/forms/form-modal';
import {
  type CreditCardPurchaseForm,
  type CreditCardPurchaseRow,
  type CreditCardPurchaseRowsForm,
  creditCardPurchaseBatchFormSchema,
  creditCardPurchaseFormSchema,
  newCreditCardPurchaseRow,
  toCreateCreditCardPurchaseBatchPayload,
  toUpdateCreditCardPurchasePayload,
} from '../../domain/credit-card-form.schemas';
import type { CreditCardPurchase } from '../../domain/credit-card.schema';
import {
  useCreateCreditCardPurchaseBatch,
  useUpdateCreditCardPurchase,
} from '../../infra/credit-cards.queries';
import { CreditCardPurchaseFields } from './credit-card-purchase-fields';
import { CreditCardPurchaseRows } from './credit-card-purchase-rows';

interface CreditCardPurchaseFormModalProps {
  open: boolean;
  purchase?: CreditCardPurchase;
  draft?: CreditCardPurchaseRow;
  onCreated?: () => void;
  onClose: () => void;
}

const MODAL_WIDTH = 720;

const editFormSchema = creditCardPurchaseFormSchema.pick({
  description: true,
  categoryUuid: true,
  notes: true,
});

const editValuesOf = (
  purchase: CreditCardPurchase,
): Partial<CreditCardPurchaseForm> => ({
  cardUuid: purchase.card.uuid,
  categoryUuid: purchase.category.uuid,
  description: purchase.description,
  amount: purchase.amount,
  purchaseDate: dayjs(purchase.purchaseDate),
  installmentCount: purchase.installmentCount,
  notes: purchase.notes ?? undefined,
});

const CreatePurchasesModal = ({
  open,
  draft,
  onCreated,
  onClose,
}: Omit<CreditCardPurchaseFormModalProps, 'purchase'>) => {
  const { t } = useTranslation();
  const { showError } = useFeedbackModal();
  const createMutation = useCreateCreditCardPurchaseBatch();

  const submit = (values: CreditCardPurchaseRowsForm) => {
    createMutation.mutate(
      toCreateCreditCardPurchaseBatchPayload(
        creditCardPurchaseBatchFormSchema.parse(values),
      ),
      {
        onSuccess: () => {
          onCreated?.();
          onClose();
        },
        onError: showError,
      },
    );
  };

  return (
    <FormModal<CreditCardPurchaseRowsForm>
      open={open}
      title={t('creditCards.purchases.create.title')}
      initialValues={{
        purchases: [{ ...newCreditCardPurchaseRow(), ...draft }],
      }}
      submitting={createMutation.isPending}
      width={MODAL_WIDTH}
      onSubmit={submit}
      onCancel={onClose}
    >
      <CreditCardPurchaseRows />
    </FormModal>
  );
};

const EditPurchaseModal = ({
  open,
  purchase,
  onClose,
}: CreditCardPurchaseFormModalProps & { purchase: CreditCardPurchase }) => {
  const { t } = useTranslation();
  const { showError } = useFeedbackModal();
  const updateMutation = useUpdateCreditCardPurchase();

  const submit = (values: CreditCardPurchaseForm) => {
    updateMutation.mutate(
      {
        uuid: purchase.uuid,
        ...toUpdateCreditCardPurchasePayload(
          editFormSchema.parse(values),
          purchase,
        ),
      },
      { onSuccess: onClose, onError: showError },
    );
  };

  return (
    <FormModal<CreditCardPurchaseForm>
      open={open}
      title={t('creditCards.purchases.edit.title')}
      initialValues={editValuesOf(purchase)}
      submitting={updateMutation.isPending}
      width={MODAL_WIDTH}
      onSubmit={submit}
      onCancel={onClose}
    >
      <Alert
        type="info"
        showIcon
        title={t('creditCards.hints.purchaseLocked')}
        style={{ marginBottom: 16 }}
      />
      <CreditCardPurchaseFields
        fieldName={(field) => field}
        purchase={purchase}
      />
    </FormModal>
  );
};

export const CreditCardPurchaseFormModal = ({
  purchase,
  ...props
}: CreditCardPurchaseFormModalProps) =>
  purchase ? (
    <EditPurchaseModal {...props} purchase={purchase} />
  ) : (
    <CreatePurchasesModal {...props} />
  );
