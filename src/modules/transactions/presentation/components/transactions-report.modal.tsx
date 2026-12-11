import { Form, Select } from 'antd';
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
import { ReportPeriodField } from '@/shared/reports/report-period-field';
import {
  type TransactionsReportForm,
  toTransactionsReportParams,
} from '../../domain/transactions-report';
import {
  transactionStateSchema,
  transactionTypeSchema,
} from '../../domain/transaction.schema';
import { fetchTransactionsReport } from '../../infra/transactions.api';
import { ReportModal } from '@/shared/reports/report.modal';

interface TransactionsReportModalProps {
  open: boolean;
  initialValues: TransactionsReportForm;
  onClose: () => void;
}

export const TransactionsReportModal = ({
  open,
  initialValues,
  onClose,
}: TransactionsReportModalProps) => {
  const { t } = useTranslation();
  const can = useCan();

  return (
    <ReportModal
      open={open}
      title={t('transactions.report.title')}
      initialValues={initialValues}
      fetchReport={(values) =>
        fetchTransactionsReport(toTransactionsReportParams(values))
      }
      onClose={onClose}
    >
      <ReportPeriodField name="period" label={t('reports.period')} />
      <Form.Item name="type" label={t('transactions.fields.type')}>
        <Select
          allowClear
          placeholder={t('reports.all')}
          options={transactionTypeSchema.options.map((option) => ({
            value: option,
            label: t(`transactions.types.${option}`),
          }))}
        />
      </Form.Item>
      <Form.Item name="state" label={t('transactions.fields.state')}>
        <Select
          allowClear
          placeholder={t('reports.all')}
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
            placeholder={t('reports.all')}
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
            placeholder={t('reports.all')}
            listQuery={(name) => transactionCategoryReferencesQuery({ name })}
            detailQuery={transactionCategoryQuery}
          />
        </Form.Item>
      )}
    </ReportModal>
  );
};
