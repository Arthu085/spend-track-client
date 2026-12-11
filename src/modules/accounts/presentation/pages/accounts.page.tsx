import { PlusOutlined } from '@ant-design/icons';
import { Button, Flex } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListParams } from '@/shared/list/use-list-params';
import { useListSorting } from '@/shared/list/use-list-sorting';
import { PrintReportButton } from '@/shared/reports/print-report-button';
import {
  accountFiltersShape,
  defaultAccountFilters,
} from '../../domain/account-form.schemas';
import { type Account, accountSortBySchema } from '../../domain/account.schema';
import { accountsReportFormOf } from '../../domain/accounts-report';
import { useAccounts } from '../../infra/accounts.queries';
import { AccountFormModal } from '../components/account-form.modal';
import { AccountsFilters } from '../components/accounts-filters';
import { AccountsReportModal } from '../components/accounts-report.modal';
import { AccountsTable } from '../components/accounts-table';

type EditorState = { mode: 'create' } | { mode: 'edit'; account: Account };

export const AccountsPage = () => {
  const { t } = useTranslation();
  const can = useCan();
  const listParams = useListParams(accountFiltersShape, defaultAccountFilters);
  const listSorting = useListSorting(accountSortBySchema);
  const { page, limit, filters } = listParams;
  const accountsQuery = useAccounts({
    page,
    limit,
    ...filters,
    ...listSorting.sorting,
  });
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [printing, setPrinting] = useState(false);

  return (
    <Flex vertical gap="middle">
      <ListPageHeader
        title={t('accounts.title')}
        primaryAction={
          can('CREATE', 'ACCOUNT') && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setEditor({ mode: 'create' })}
            >
              {t('accounts.create.title')}
            </Button>
          )
        }
        secondaryActions={
          <PrintReportButton onClick={() => setPrinting(true)} />
        }
      />
      <AccountsFilters listParams={listParams} />
      <AccountsTable
        query={accountsQuery}
        listParams={listParams}
        listSorting={listSorting}
        onEdit={(account) => setEditor({ mode: 'edit', account })}
      />
      <AccountFormModal
        open={editor !== null}
        account={editor?.mode === 'edit' ? editor.account : undefined}
        onClose={() => setEditor(null)}
      />
      <AccountsReportModal
        open={printing}
        initialValues={accountsReportFormOf(filters)}
        onClose={() => setPrinting(false)}
      />
    </Flex>
  );
};
