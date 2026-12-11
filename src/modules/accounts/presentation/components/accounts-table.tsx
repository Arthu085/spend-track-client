import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import type { UseQueryResult } from '@tanstack/react-query';
import {
  Flex,
  Popconfirm,
  Space,
  Switch,
  type TableColumnsType,
  Tag,
  Typography,
} from 'antd';
import { useTranslation } from 'react-i18next';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { IconActionButton } from '@/shared/components/icon-action-button';
import { formatDateOnly } from '@/shared/date/date-only';
import type { PaginatedResponse } from '@/core/http/api-envelope';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { PaginatedTable } from '@/shared/list/paginated-table';
import type { ListParams } from '@/shared/list/use-list-params';
import type { ListSorting } from '@/shared/list/use-list-sorting';
import type { z } from 'zod';
import { MoneyText } from '@/shared/money/money-text';
import type { accountFiltersShape } from '../../domain/account-form.schemas';
import type { Account, accountSortBySchema } from '../../domain/account.schema';
import {
  useDeleteAccount,
  useUpdateAccountStatus,
} from '../../infra/accounts.queries';

interface AccountsTableProps {
  query: UseQueryResult<PaginatedResponse<Account>>;
  listParams: ListParams<typeof accountFiltersShape>;
  listSorting: ListSorting<z.infer<typeof accountSortBySchema>>;
  onEdit: (account: Account) => void;
}

export const AccountsTable = ({
  query,
  listParams,
  listSorting,
  onEdit,
}: AccountsTableProps) => {
  const { t, i18n } = useTranslation();
  const { showError } = useFeedbackModal();
  const can = useCan();
  const { page, limit, setPagination } = listParams;
  const statusMutation = useUpdateAccountStatus();
  const deleteMutation = useDeleteAccount();

  const removeAccount = (uuid: string) => {
    const isLastRowOfPage = query.data?.data.length === 1 && page > 1;

    deleteMutation.mutate(uuid, {
      onSuccess: () => {
        if (isLastRowOfPage) {
          setPagination(page - 1, limit);
        }
      },
      onError: showError,
    });
  };

  const columns: TableColumnsType<Account> = [
    {
      title: t('accounts.fields.name'),
      dataIndex: 'name',
      ...listSorting.columnSorting('name'),
      render: (_, { name, isDefault }) => (
        <Space size="small" wrap>
          {name}
          {isDefault && <Tag>{t('accounts.default')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('accounts.fields.type'),
      dataIndex: 'typeLabel',
      ...listSorting.columnSorting('type'),
    },
    {
      title: t('accounts.fields.currentBalance'),
      dataIndex: 'currentBalance',
      align: 'right',
      render: (_, { currentBalance }) => <MoneyText amount={currentBalance} />,
    },
    {
      title: t('accounts.fields.openingBalance'),
      dataIndex: 'openingBalance',
      ...listSorting.columnSorting('openingBalance'),
      align: 'right',
      render: (_, { openingBalance, openingBalanceDate }) => (
        <Flex vertical align="end">
          <MoneyText amount={openingBalance} />
          <Typography.Text type="secondary">
            {t('accounts.openingBalanceOn', {
              date: formatDateOnly(openingBalanceDate, i18n.language),
            })}
          </Typography.Text>
        </Flex>
      ),
    },
    {
      title: t('accounts.fields.status'),
      dataIndex: 'status',
      ...listSorting.columnSorting('status'),
      render: (_, { uuid, name, status, statusLabel }) => (
        <Space>
          {can('UPDATE', 'ACCOUNT') && (
            <Switch
              size="small"
              aria-label={t('accounts.actions.toggleStatus', { name })}
              checked={status === 'ACTIVE'}
              loading={
                statusMutation.isPending &&
                statusMutation.variables.uuid === uuid
              }
              onChange={(checked) => {
                statusMutation.mutate(
                  { uuid, status: checked ? 'ACTIVE' : 'INACTIVE' },
                  { onError: showError },
                );
              }}
            />
          )}
          {statusLabel}
        </Space>
      ),
    },
    {
      title: t('accounts.fields.actions'),
      key: 'actions',
      render: (_, account) => (
        <Space>
          {can('UPDATE', 'ACCOUNT') && (
            <IconActionButton
              size="small"
              icon={<EditOutlined />}
              label={t('accounts.actions.edit', { name: account.name })}
              disabled={account.status === 'INACTIVE'}
              onClick={() => onEdit(account)}
            />
          )}
          {can('DELETE', 'ACCOUNT') && (
            <Popconfirm
              title={t('accounts.delete.title')}
              description={t('accounts.delete.description', {
                name: account.name,
              })}
              okText={t('common.delete')}
              cancelText={t('common.cancel')}
              okButtonProps={{ danger: true }}
              onConfirm={() => removeAccount(account.uuid)}
            >
              <IconActionButton
                size="small"
                danger
                icon={<DeleteOutlined />}
                label={t('accounts.actions.delete', { name: account.name })}
                loading={
                  deleteMutation.isPending &&
                  deleteMutation.variables === account.uuid
                }
              />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PaginatedTable
      query={query}
      listParams={listParams}
      rowKey="uuid"
      columns={columns}
      onChange={(_pagination, _filters, sorter, extra) => {
        if (extra.action === 'sort' && !Array.isArray(sorter)) {
          listSorting.setSorting(sorter.columnKey, sorter.order);
        }
      }}
      locale={{ emptyText: t('accounts.empty') }}
    />
  );
};
