import { Form, Input, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  accountQuery,
  accountReferencesQuery,
} from '@/modules/accounts/infra/accounts.queries';
import {
  transactionCategoryQuery,
  transactionCategoryReferencesQuery,
} from '@/modules/transaction-categories/infra/transaction-categories.queries';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { ListFiltersForm } from '@/shared/list/list-filters-form';
import type { ListParams } from '@/shared/list/use-list-params';
import {
  TRANSACTION_DESCRIPTION_MAX_LENGTH,
  type transactionFiltersShape,
} from '../../domain/transaction-form.schemas';
import {
  transactionStateSchema,
  transactionTypeSchema,
} from '../../domain/transaction.schema';

interface TransactionsFiltersProps {
  listParams: ListParams<typeof transactionFiltersShape>;
}

export const TransactionsFilters = ({
  listParams,
}: TransactionsFiltersProps) => {
  const { t } = useTranslation();
  const can = useCan();
  const { type } = listParams.filters;
  const kind = type === 'INCOME' || type === 'EXPENSE' ? type : undefined;

  return (
    <ListFiltersForm listParams={listParams}>
      <Form.Item name="type" label={t('transactions.fields.type')}>
        <Select
          allowClear
          options={transactionTypeSchema.options.map((option) => ({
            value: option,
            label: t(`transactions.types.${option}`),
          }))}
        />
      </Form.Item>
      <Form.Item name="state" label={t('transactions.fields.state')}>
        <Select
          allowClear
          options={transactionStateSchema.options.map((option) => ({
            value: option,
            label: t(`transactions.states.${option}`),
          }))}
        />
      </Form.Item>
      {can('READ', 'ACCOUNT') && (
        <Form.Item name="accountUuid" label={t('transactions.fields.account')}>
          <ReferenceSelect
            allowClear
            listQuery={(name) => accountReferencesQuery({ name })}
            detailQuery={accountQuery}
          />
        </Form.Item>
      )}
      {can('READ', 'TRANSACTION_CATEGORY') && (
        <Form.Item
          name="categoryUuid"
          label={t('transactions.fields.category')}
        >
          <ReferenceSelect
            allowClear
            listQuery={(name) =>
              transactionCategoryReferencesQuery({ kind, name })
            }
            detailQuery={transactionCategoryQuery}
          />
        </Form.Item>
      )}
      <Form.Item
        name="description"
        label={t('transactions.fields.description')}
      >
        <Input maxLength={TRANSACTION_DESCRIPTION_MAX_LENGTH} />
      </Form.Item>
    </ListFiltersForm>
  );
};
