import { Form, Select } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  type RecurrencesReportForm,
  toRecurrencesReportParams,
} from '../../domain/recurrences-report';
import {
  recurrenceStateSchema,
  recurrenceTypeSchema,
} from '../../domain/recurrence.schema';
import { fetchRecurrencesReport } from '../../infra/recurrences.api';
import { ReportModal } from '@/shared/reports/report.modal';

interface RecurrencesReportModalProps {
  open: boolean;
  initialValues: RecurrencesReportForm;
  onClose: () => void;
}

export const RecurrencesReportModal = ({
  open,
  initialValues,
  onClose,
}: RecurrencesReportModalProps) => {
  const { t } = useTranslation();

  return (
    <ReportModal
      open={open}
      title={t('recurrences.report.title')}
      initialValues={initialValues}
      fetchReport={(values) =>
        fetchRecurrencesReport(toRecurrencesReportParams(values))
      }
      onClose={onClose}
    >
      <Form.Item name="type" label={t('recurrences.fields.type')}>
        <Select
          allowClear
          placeholder={t('reports.all')}
          options={recurrenceTypeSchema.options.map((option) => ({
            value: option,
            label: t(`recurrences.types.${option}`),
          }))}
        />
      </Form.Item>
      <Form.Item name="state" label={t('recurrences.fields.state')}>
        <Select
          allowClear
          placeholder={t('reports.all')}
          options={recurrenceStateSchema.options.map((option) => ({
            value: option,
            label: t(`recurrences.states.${option}`),
          }))}
        />
      </Form.Item>
    </ReportModal>
  );
};
