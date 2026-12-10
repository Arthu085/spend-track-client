import { useTranslation } from 'react-i18next';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { FormModal } from '@/shared/forms/form-modal';
import {
  toUsersReportParams,
  type UsersReportForm,
} from '../../domain/users-report';
import { useOpenUsersReport } from '../../infra/users.queries';
import { UsersReportFields } from './users-report-fields';

interface UsersReportModalProps {
  open: boolean;
  onClose: () => void;
}

const initialValues: UsersReportForm = {
  includeInactive: false,
  orientation: 'PORTRAIT',
};

export const UsersReportModal = ({ open, onClose }: UsersReportModalProps) => {
  const { t } = useTranslation();
  const { showError } = useFeedbackModal();
  const reportMutation = useOpenUsersReport();
  const title = t('users.report.title');

  return (
    <FormModal<UsersReportForm>
      open={open}
      title={title}
      submitText={t('users.report.submit')}
      initialValues={initialValues}
      submitting={reportMutation.isPending}
      onSubmit={(values) => {
        reportMutation.mutate(
          { params: toUsersReportParams(values), fileName: `${title}.pdf` },
          { onError: showError },
        );
      }}
      onCancel={onClose}
    >
      <UsersReportFields />
    </FormModal>
  );
};
