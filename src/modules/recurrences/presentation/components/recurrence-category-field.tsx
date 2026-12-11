import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import type { TransactionCategoryKind } from '@/modules/transaction-categories/domain/transaction-category.schema';
import {
  transactionCategoryQuery,
  transactionCategoryReferencesQuery,
} from '@/modules/transaction-categories/infra/transaction-categories.queries';
import { requiredUuidSchema } from '@/modules/transactions/domain/transaction-form.schemas';
import {
  type Reference,
  ReferenceSelect,
} from '@/shared/forms/reference-select';
import { zodRule } from '@/shared/forms/zod-rule';

interface RecurrenceCategoryFieldProps {
  kind: TransactionCategoryKind;
  retained?: Reference;
}

export const RecurrenceCategoryField = ({
  kind,
  retained,
}: RecurrenceCategoryFieldProps) => {
  const { t } = useTranslation();

  return (
    <Form.Item
      name="categoryUuid"
      label={t('recurrences.fields.category')}
      rules={[zodRule(requiredUuidSchema)]}
    >
      <ReferenceSelect
        listQuery={(name) =>
          transactionCategoryReferencesQuery({ kind, status: 'ACTIVE', name })
        }
        detailQuery={transactionCategoryQuery}
        references={retained ? [retained] : undefined}
      />
    </Form.Item>
  );
};
