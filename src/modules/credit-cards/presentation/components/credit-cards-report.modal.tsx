import { useTranslation } from 'react-i18next';
import { IncludeInactiveField } from '@/shared/reports/include-inactive-field';
import {
  type CreditCardsReportForm,
  toCreditCardsReportParams,
} from '../../domain/credit-cards-report';
import { fetchCreditCardsReport } from '../../infra/credit-cards.api';
import { ReportModal } from '@/shared/reports/report.modal';

interface CreditCardsReportModalProps {
  open: boolean;
  initialValues: CreditCardsReportForm;
  onClose: () => void;
}

export const CreditCardsReportModal = ({
  open,
  initialValues,
  onClose,
}: CreditCardsReportModalProps) => {
  const { t } = useTranslation();

  return (
    <ReportModal
      open={open}
      title={t('creditCards.report.title')}
      initialValues={initialValues}
      fetchReport={(values) =>
        fetchCreditCardsReport(toCreditCardsReportParams(values))
      }
      onClose={onClose}
    >
      <IncludeInactiveField label={t('creditCards.report.includeInactive')} />
    </ReportModal>
  );
};
