import { Form, Input } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  transactionCategoryQuery,
  transactionCategoryReferencesQuery,
} from '@/modules/transaction-categories/infra/transaction-categories.queries';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { ListFiltersForm } from '@/shared/list/list-filters-form';
import type { ListParams } from '@/shared/list/use-list-params';
import {
  PURCHASE_DESCRIPTION_MAX_LENGTH,
  type creditCardPurchaseFiltersShape,
} from '../../domain/credit-card-form.schemas';
import {
  creditCardQuery,
  creditCardReferencesQuery,
} from '../../infra/credit-cards.queries';

interface CreditCardPurchasesFiltersProps {
  listParams: ListParams<typeof creditCardPurchaseFiltersShape>;
}

export const CreditCardPurchasesFilters = ({
  listParams,
}: CreditCardPurchasesFiltersProps) => {
  const { t } = useTranslation();
  const can = useCan();

  return (
    <ListFiltersForm listParams={listParams}>
      <Form.Item name="cardUuid" label={t('creditCards.fields.card')}>
        <ReferenceSelect
          allowClear
          listQuery={(name) => creditCardReferencesQuery({ name })}
          detailQuery={creditCardQuery}
        />
      </Form.Item>
      {can('READ', 'TRANSACTION_CATEGORY') && (
        <Form.Item name="categoryUuid" label={t('creditCards.fields.category')}>
          <ReferenceSelect
            allowClear
            listQuery={(name) =>
              transactionCategoryReferencesQuery({ kind: 'EXPENSE', name })
            }
            detailQuery={transactionCategoryQuery}
          />
        </Form.Item>
      )}
      <Form.Item name="description" label={t('creditCards.fields.description')}>
        <Input maxLength={PURCHASE_DESCRIPTION_MAX_LENGTH} />
      </Form.Item>
    </ListFiltersForm>
  );
};
