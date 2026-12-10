import { Form, Radio } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { FormModal } from '@/shared/forms/form-modal';
import { REPORT_ORIENTATIONS, type ReportFormBase } from './report-options';
import { useOpenReport } from './use-open-report';

interface ReportModalProps<T extends ReportFormBase> {
  open: boolean;
  title: string;
  initialValues: T;
  fetchReport: (values: T) => Promise<Blob>;
  onClose: () => void;
  children?: ReactNode;
}

export const ReportModal = <T extends ReportFormBase>({
  open,
  title,
  initialValues,
  fetchReport,
  onClose,
  children,
}: ReportModalProps<T>) => {
  const { t } = useTranslation();
  const { showError } = useFeedbackModal();
  const reportMutation = useOpenReport();

  return (
    <FormModal<T>
      open={open}
      title={title}
      submitText={t('reports.submit')}
      initialValues={initialValues}
      submitting={reportMutation.isPending}
      onSubmit={(values) => {
        reportMutation.mutate(
          { fetchReport: () => fetchReport(values), fileName: `${title}.pdf` },
          { onError: showError },
        );
      }}
      onCancel={onClose}
    >
      {children}
      <Form.Item name="orientation" label={t('reports.orientation')}>
        <Radio.Group
          options={REPORT_ORIENTATIONS.map((orientation) => ({
            value: orientation,
            label: t(`reports.orientations.${orientation}`),
          }))}
        />
      </Form.Item>
    </FormModal>
  );
};
