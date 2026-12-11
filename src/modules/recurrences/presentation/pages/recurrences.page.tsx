import { PlusOutlined } from '@ant-design/icons';
import { Button, Flex } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalTarget } from '@/shared/forms/use-modal-target';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListParams } from '@/shared/list/use-list-params';
import { useListSorting } from '@/shared/list/use-list-sorting';
import { PrintReportButton } from '@/shared/reports/print-report-button';
import {
  defaultRecurrenceFilters,
  recurrenceFiltersShape,
} from '../../domain/recurrence-form.schemas';
import {
  type Recurrence,
  recurrenceSortBySchema,
} from '../../domain/recurrence.schema';
import { recurrencesReportFormOf } from '../../domain/recurrences-report';
import { useRecurrences } from '../../infra/recurrences.queries';
import { EditRecurrenceModal } from '../components/edit-recurrence.modal';
import { EndRecurrenceModal } from '../components/end-recurrence.modal';
import { recurrenceFormDependencies } from '../components/recurrence-form.dependencies';
import { RecurrenceFormModal } from '../components/recurrence-form.modal';
import { RecurrenceOccurrencesModal } from '../components/recurrence-occurrences.modal';
import { RecurrencesFilters } from '../components/recurrences-filters';
import { RecurrencesReportModal } from '../components/recurrences-report.modal';
import { RecurrencesTable } from '../components/recurrences-table';

export const RecurrencesPage = () => {
  const { t } = useTranslation();
  const can = useCan();
  const listParams = useListParams(
    recurrenceFiltersShape,
    defaultRecurrenceFilters,
  );
  const { page, limit, filters } = listParams;
  const listSorting = useListSorting(recurrenceSortBySchema);
  const recurrencesQuery = useRecurrences({
    page,
    limit,
    ...filters,
    ...listSorting.sorting,
  });
  const [isCreating, setCreating] = useState(false);
  const editing = useModalTarget<Recurrence>();
  const ending = useModalTarget<Recurrence>();
  const viewing = useModalTarget<Recurrence>();
  const [printing, setPrinting] = useState(false);

  return (
    <Flex vertical gap="middle">
      <ListPageHeader
        title={t('recurrences.title')}
        primaryAction={
          can('CREATE', 'RECURRENCE', recurrenceFormDependencies) && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreating(true)}
            >
              {t('recurrences.create.title')}
            </Button>
          )
        }
        secondaryActions={
          <PrintReportButton onClick={() => setPrinting(true)} />
        }
      />
      <RecurrencesFilters listParams={listParams} />
      <RecurrencesTable
        query={recurrencesQuery}
        listParams={listParams}
        listSorting={listSorting}
        onShowOccurrences={viewing.show}
        onEdit={editing.show}
        onEnd={ending.show}
      />
      <RecurrenceFormModal
        open={isCreating}
        onClose={() => setCreating(false)}
      />
      <EditRecurrenceModal
        open={editing.open}
        recurrence={editing.target}
        onClose={editing.close}
      />
      <EndRecurrenceModal
        open={ending.open}
        recurrence={ending.target}
        onClose={ending.close}
      />
      <RecurrenceOccurrencesModal
        open={viewing.open}
        recurrence={viewing.target}
        onClose={viewing.close}
      />
      <RecurrencesReportModal
        open={printing}
        initialValues={recurrencesReportFormOf(filters)}
        onClose={() => setPrinting(false)}
      />
    </Flex>
  );
};
