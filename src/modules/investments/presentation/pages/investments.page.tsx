import { PlusOutlined, SyncOutlined } from '@ant-design/icons';
import { Button, Flex } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppRoutes } from '@/core/router/app-routes';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ButtonLink } from '@/shared/components/button-link';
import { useModalTarget } from '@/shared/forms/use-modal-target';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListParams } from '@/shared/list/use-list-params';
import { useListSorting } from '@/shared/list/use-list-sorting';
import { PrintReportButton } from '@/shared/reports/print-report-button';
import {
  defaultInvestmentFilters,
  investmentFiltersShape,
} from '../../domain/investment-form.schemas';
import {
  type Investment,
  investmentSortBySchema,
} from '../../domain/investment.schema';
import { investmentsReportFormOf } from '../../domain/investments-report';
import { useInvestments } from '../../infra/investments.queries';
import { InvestmentFormModal } from '../components/investment-form.modal';
import {
  InvestmentMovementModal,
  type MovementTarget,
} from '../components/investment-movement.modal';
import { InvestmentValuationModal } from '../components/investment-valuation.modal';
import { InvestmentsFilters } from '../components/investments-filters';
import { InvestmentsReportModal } from '../components/investments-report.modal';
import { InvestmentsTable } from '../components/investments-table';

type EditorState =
  { mode: 'create' } | { mode: 'edit'; investment: Investment };

const RECURRING_CONTRIBUTIONS_PATH = `${AppRoutes.RECURRENCES}?type=INVESTMENT_CONTRIBUTION`;

export const InvestmentsPage = () => {
  const { t } = useTranslation();
  const can = useCan();
  const listParams = useListParams(
    investmentFiltersShape,
    defaultInvestmentFilters,
  );
  const listSorting = useListSorting(investmentSortBySchema);
  const { page, limit, filters } = listParams;
  const investmentsQuery = useInvestments({
    page,
    limit,
    ...filters,
    ...listSorting.sorting,
  });
  const [editor, setEditor] = useState<EditorState | null>(null);
  const moving = useModalTarget<MovementTarget>();
  const valuating = useModalTarget<Investment>();
  const [printing, setPrinting] = useState(false);

  return (
    <Flex vertical gap="middle">
      <ListPageHeader
        title={t('investments.title')}
        description={t('investments.description')}
        primaryAction={
          can('CREATE', 'INVESTMENT') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setEditor({ mode: 'create' })}
            >
              {t('investments.create.title')}
            </Button>
          )
        }
        secondaryActions={
          <>
            <PrintReportButton onClick={() => setPrinting(true)} />
            {can('READ', 'RECURRENCE') && (
              <ButtonLink
                to={RECURRING_CONTRIBUTIONS_PATH}
                icon={<SyncOutlined />}
              >
                {t('investments.recurringContributions')}
              </ButtonLink>
            )}
          </>
        }
      />
      <InvestmentsFilters listParams={listParams} />
      <InvestmentsTable
        query={investmentsQuery}
        listParams={listParams}
        listSorting={listSorting}
        onEdit={(investment) => setEditor({ mode: 'edit', investment })}
        onMove={(investment, type) => moving.show({ investment, type })}
        onValuate={(investment) => valuating.show(investment)}
      />
      <InvestmentFormModal
        open={editor !== null}
        investment={editor?.mode === 'edit' ? editor.investment : undefined}
        onClose={() => setEditor(null)}
      />
      <InvestmentMovementModal
        open={moving.open}
        target={moving.target}
        onClose={moving.close}
      />
      <InvestmentValuationModal
        open={valuating.open}
        investment={valuating.target}
        onClose={valuating.close}
      />
      <InvestmentsReportModal
        open={printing}
        initialValues={investmentsReportFormOf(filters)}
        onClose={() => setPrinting(false)}
      />
    </Flex>
  );
};
