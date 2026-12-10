import { Form, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { IncludeInactiveField } from '@/shared/reports/include-inactive-field';
import {
  type AccountsReportForm,
  toAccountsReportParams,
} from '../../domain/accounts-report';
import { accountTypeSchema } from '../../domain/account.schema';
import { fetchAccountsReport } from '../../infra/accounts.api';
import { ReportModal } from '@/shared/reports/report.modal';

interface AccountsReportModalProps {
  open: boolean;
  initialValues: AccountsReportForm;
  onClose: () => void;
}

export const AccountsReportModal = ({
  open,
  initialValues,
  onClose,
}: AccountsReportModalProps) => {
  const { t } = useTranslation();

  return (
    <ReportModal
      open={open}
      title={t('accounts.report.title')}
      initialValues={initialValues}
      fetchReport={(values) =>
        fetchAccountsReport(toAccountsReportParams(values))
      }
      onClose={onClose}
    >
      <Form.Item name="type" label={t('accounts.fields.type')}>
        <Select
          allowClear
          placeholder={t('reports.all')}
          options={accountTypeSchema.options.map((option) => ({
            value: option,
            label: t(`accounts.types.${option}`),
          }))}
        />
      </Form.Item>
      <IncludeInactiveField label={t('accounts.report.includeInactive')} />
    </ReportModal>
  );
};
