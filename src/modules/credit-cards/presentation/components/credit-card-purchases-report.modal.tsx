import { Form } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  transactionCategoryQuery,
  transactionCategoryReferencesQuery,
} from '@/modules/transaction-categories/infra/transaction-categories.queries';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { ReportPeriodField } from '@/shared/reports/report-period-field';
import {
  type CreditCardPurchasesReportForm,
  toCreditCardPurchasesReportParams,
} from '../../domain/credit-card-purchases-report';
import { fetchCreditCardPurchasesReport } from '../../infra/credit-cards.api';
import {
  creditCardQuery,
  creditCardReferencesQuery,
} from '../../infra/credit-cards.queries';
import { ReportModal } from '@/shared/reports/report.modal';

interface CreditCardPurchasesReportModalProps {
  open: boolean;
  initialValues: CreditCardPurchasesReportForm;
  onClose: () => void;
}

export const CreditCardPurchasesReportModal = ({
  open,
  initialValues,
  onClose,
}: CreditCardPurchasesReportModalProps) => {
  const { t } = useTranslation();
  const can = useCan();

  return (
    <ReportModal
      open={open}
      title={t('creditCards.purchases.report.title')}
      initialValues={initialValues}
      fetchReport={(values) =>
        fetchCreditCardPurchasesReport(
          toCreditCardPurchasesReportParams(values),
        )
      }
      onClose={onClose}
    >
      <ReportPeriodField name="period" label={t('reports.period')} />
      <Form.Item name="cardUuid" label={t('creditCards.fields.card')}>
        <ReferenceSelect
          allowClear
          placeholder={t('reports.all')}
          listQuery={(name) => creditCardReferencesQuery({ name })}
          detailQuery={creditCardQuery}
        />
      </Form.Item>
      {can('READ', 'TRANSACTION_CATEGORY') && (
        <Form.Item name="categoryUuid" label={t('creditCards.fields.category')}>
          <ReferenceSelect
            allowClear
            placeholder={t('reports.all')}
            listQuery={(name) =>
              transactionCategoryReferencesQuery({ kind: 'EXPENSE', name })
            }
            detailQuery={transactionCategoryQuery}
          />
        </Form.Item>
      )}
    </ReportModal>
  );
};
