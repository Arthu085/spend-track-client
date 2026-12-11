import { PlusOutlined, ShoppingOutlined } from '@ant-design/icons';
import { Button, Flex, Form } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppRoutes } from '@/core/router/app-routes';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ButtonLink } from '@/shared/components/button-link';
import { RecordStatusSelect } from '@/shared/forms/record-status-select';
import { useModalTarget } from '@/shared/forms/use-modal-target';
import { ListFiltersForm } from '@/shared/list/list-filters-form';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListParams } from '@/shared/list/use-list-params';
import { useListSorting } from '@/shared/list/use-list-sorting';
import { PrintReportButton } from '@/shared/reports/print-report-button';
import {
  creditCardFiltersShape,
  defaultCreditCardFilters,
} from '../../domain/credit-card-form.schemas';
import {
  type CreditCard,
  creditCardSortBySchema,
} from '../../domain/credit-card.schema';
import { creditCardsReportFormOf } from '../../domain/credit-cards-report';
import { useCreditCards } from '../../infra/credit-cards.queries';
import { CreditCardFormModal } from '../components/credit-card-form.modal';
import { CreditCardsReportModal } from '../components/credit-cards-report.modal';
import { CreditCardsTable } from '../components/credit-cards-table';

export const CreditCardsPage = () => {
  const { t } = useTranslation();
  const can = useCan();
  const listParams = useListParams(
    creditCardFiltersShape,
    defaultCreditCardFilters,
  );
  const listSorting = useListSorting(creditCardSortBySchema);
  const { page, limit, filters } = listParams;
  const cardsQuery = useCreditCards({
    page,
    limit,
    ...filters,
    ...listSorting.sorting,
  });
  const editor = useModalTarget<CreditCard>();
  const [printing, setPrinting] = useState(false);

  return (
    <Flex vertical gap="middle">
      <ListPageHeader
        title={t('creditCards.title')}
        primaryAction={
          can('CREATE', 'CREDIT_CARD') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => editor.show()}
            >
              {t('creditCards.create.title')}
            </Button>
          )
        }
        secondaryActions={
          <>
            <PrintReportButton onClick={() => setPrinting(true)} />
            <ButtonLink
              to={AppRoutes.CREDIT_CARD_PURCHASES}
              icon={<ShoppingOutlined />}
            >
              {t('creditCards.purchases.title')}
            </ButtonLink>
          </>
        }
      />
      <ListFiltersForm listParams={listParams}>
        <Form.Item name="status" label={t('creditCards.fields.status')}>
          <RecordStatusSelect />
        </Form.Item>
      </ListFiltersForm>
      <CreditCardsTable
        query={cardsQuery}
        listParams={listParams}
        listSorting={listSorting}
        onEdit={editor.show}
      />
      <CreditCardFormModal
        open={editor.open}
        card={editor.target}
        onClose={editor.close}
      />
      <CreditCardsReportModal
        open={printing}
        initialValues={creditCardsReportFormOf(filters)}
        onClose={() => setPrinting(false)}
      />
    </Flex>
  );
};
