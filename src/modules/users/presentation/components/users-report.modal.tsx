import { useTranslation } from 'react-i18next';
import { ReportModal } from '@/shared/reports/report.modal';
import {
  initialUsersReportForm,
  toUsersReportParams,
} from '../../domain/users-report';
import { fetchUsersReport } from '../../infra/users.api';
import { UsersReportFields } from './users-report-fields';

interface UsersReportModalProps {
  open: boolean;
  onClose: () => void;
}

export const UsersReportModal = ({ open, onClose }: UsersReportModalProps) => {
  const { t } = useTranslation();

  return (
    <ReportModal
      open={open}
      title={t('users.report.title')}
      initialValues={initialUsersReportForm}
      fetchReport={(values) => fetchUsersReport(toUsersReportParams(values))}
      onClose={onClose}
    >
      <UsersReportFields />
    </ReportModal>
  );
};
