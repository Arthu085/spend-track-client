import { Form, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import { IncludeInactiveField } from '@/shared/reports/include-inactive-field';
import {
  type InvestmentsReportForm,
  toInvestmentsReportParams,
} from '../../domain/investments-report';
import { investmentTypeSchema } from '../../domain/investment.schema';
import { fetchInvestmentsReport } from '../../infra/investments.api';
import { ReportModal } from '@/shared/reports/report.modal';

interface InvestmentsReportModalProps {
  open: boolean;
  initialValues: InvestmentsReportForm;
  onClose: () => void;
}

export const InvestmentsReportModal = ({
  open,
  initialValues,
  onClose,
}: InvestmentsReportModalProps) => {
  const { t } = useTranslation();

  return (
    <ReportModal
      open={open}
      title={t('investments.report.title')}
      initialValues={initialValues}
      fetchReport={(values) =>
        fetchInvestmentsReport(toInvestmentsReportParams(values))
      }
      onClose={onClose}
    >
      <Form.Item name="type" label={t('investments.fields.type')}>
        <Select
          allowClear
          placeholder={t('reports.all')}
          options={investmentTypeSchema.options.map((option) => ({
            value: option,
            label: t(`investments.types.${option}`),
          }))}
        />
      </Form.Item>
      <IncludeInactiveField label={t('investments.report.includeInactive')} />
    </ReportModal>
  );
};
