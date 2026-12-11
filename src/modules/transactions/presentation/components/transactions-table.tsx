import {
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  StopOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import type { UseQueryResult } from '@tanstack/react-query';
import {
  Badge,
  Flex,
  Popconfirm,
  Space,
  type TableColumnsType,
  Tag,
  Typography,
} from 'antd';
import { useTranslation } from 'react-i18next';
import type { PaginatedResponse } from '@/core/http/api-envelope';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { IconActionButton } from '@/shared/components/icon-action-button';
import { formatDateOnly, todayDateOnly } from '@/shared/date/date-only';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { PaginatedTable } from '@/shared/list/paginated-table';
import type { ListParams } from '@/shared/list/use-list-params';
import type { ListSorting } from '@/shared/list/use-list-sorting';
import type { z } from 'zod';
import type { transactionFiltersShape } from '../../domain/transaction-form.schemas';
import {
  isOverdue,
  type Transaction,
  type transactionSortBySchema,
} from '../../domain/transaction.schema';
import {
  useDeleteTransaction,
  useUpdateTransactionState,
} from '../../infra/transactions.queries';
import { TransactionAmount } from './transaction-amount';
import { TransactionStateTag } from './transaction-state-tag';
import { transactionFormDependencies } from './transaction-form.dependencies';

interface TransactionsTableProps {
  query: UseQueryResult<PaginatedResponse<Transaction>>;
  listParams: ListParams<typeof transactionFiltersShape>;
  listSorting: ListSorting<z.infer<typeof transactionSortBySchema>>;
  onEdit: (transaction: Transaction) => void;
  onComplete: (transaction: Transaction) => void;
}

export const TransactionsTable = ({
  query,
  listParams,
  listSorting,
  onEdit,
  onComplete,
}: TransactionsTableProps) => {
  const { t, i18n } = useTranslation();
  const { showError, confirmWarning } = useFeedbackModal();
  const can = useCan();
  const canUpdate = can('UPDATE', 'TRANSACTION');
  const canEdit = can('UPDATE', 'TRANSACTION', transactionFormDependencies);
  const canView = can('READ', 'TRANSACTION', transactionFormDependencies);
  const { page, limit, setPagination } = listParams;
  const stateMutation = useUpdateTransactionState();
  const deleteMutation = useDeleteTransaction();
  const today = todayDateOnly();
  const formatDate = (date: string) => formatDateOnly(date, i18n.language);

  const cancelTransaction = ({ uuid, description, state }: Transaction) => {
    confirmWarning({
      title: t('transactions.cancel.title'),
      content: t(
        state === 'COMPLETED'
          ? 'transactions.cancel.completedDescription'
          : 'transactions.cancel.plannedDescription',
        { description },
      ),
      okText: t('transactions.cancel.confirm'),
      onOk: () => {
        stateMutation.mutate(
          { uuid, state: 'CANCELED' },
          { onError: showError },
        );
      },
    });
  };

  const removeTransaction = (uuid: string) => {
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

  const columns: TableColumnsType<Transaction> = [
    {
      title: t('transactions.fields.date'),
      dataIndex: 'date',
      ...listSorting.columnSorting('date'),
      render: (_, transaction) => (
        <Space size="small" wrap>
          {formatDate(transaction.date)}
          {isOverdue(transaction, today) && (
            <Tag color="error">{t('transactions.overdue')}</Tag>
          )}
        </Space>
      ),
    },
    {
      title: t('transactions.fields.description'),
      dataIndex: 'description',
      ...listSorting.columnSorting('description'),
      render: (_, { description, notes, recurrence }) => (
        <Flex vertical>
          <Space size="small" wrap>
            {description}
            {recurrence && (
              <Tag icon={<SyncOutlined />}>{t('transactions.recurring')}</Tag>
            )}
          </Space>
          {notes && (
            <Typography.Text
              type="secondary"
              ellipsis={{ tooltip: notes }}
              style={{ maxWidth: 240 }}
            >
              {notes}
            </Typography.Text>
          )}
        </Flex>
      ),
    },
    {
      title: t('transactions.fields.type'),
      dataIndex: 'typeLabel',
      ...listSorting.columnSorting('type'),
    },
    {
      title: t('transactions.fields.category'),
      dataIndex: 'category',
      ...listSorting.columnSorting('category'),
      render: (_, { category }) =>
        category && (
          <Badge color={category.color ?? undefined} text={category.name} />
        ),
    },
    {
      title: t('transactions.fields.account'),
      dataIndex: 'account',
      ...listSorting.columnSorting('account'),
      render: (_, { account, destinationAccount }) =>
        destinationAccount
          ? t('transactions.transferRoute', {
              from: account.name,
              to: destinationAccount.name,
            })
          : account.name,
    },
    {
      title: t('transactions.fields.state'),
      dataIndex: 'state',
      ...listSorting.columnSorting('state'),
      render: (_, { state, stateLabel, completedOn }) => (
        <Flex vertical align="start">
          <TransactionStateTag state={state} stateLabel={stateLabel} />
          {completedOn && (
            <Typography.Text type="secondary">
              {t('transactions.completedOnDate', {
                date: formatDate(completedOn),
              })}
            </Typography.Text>
          )}
        </Flex>
      ),
    },
    {
      title: t('transactions.fields.amount'),
      dataIndex: 'amount',
      ...listSorting.columnSorting('amount'),
      align: 'right',
      render: (_, transaction) => (
        <TransactionAmount transaction={transaction} />
      ),
    },
    {
      title: t('transactions.fields.actions'),
      key: 'actions',
      render: (_, transaction) => {
        const { uuid, description, state } = transaction;
        const isCanceled = state === 'CANCELED';
        const isPlanned = state === 'PLANNED';

        return (
          <Space>
            {(isCanceled ? canView : canEdit) && (
              <IconActionButton
                size="small"
                icon={isCanceled ? <EyeOutlined /> : <EditOutlined />}
                label={t(
                  isCanceled
                    ? 'transactions.actions.view'
                    : 'transactions.actions.edit',
                  { description },
                )}
                onClick={() => onEdit(transaction)}
              />
            )}
            {canUpdate && isPlanned && (
              <IconActionButton
                size="small"
                icon={<CheckOutlined />}
                label={t('transactions.actions.complete', {
                  description,
                })}
                onClick={() => onComplete(transaction)}
              />
            )}
            {canUpdate && !isCanceled && (
              <IconActionButton
                size="small"
                icon={<StopOutlined />}
                label={t('transactions.actions.cancel', {
                  description,
                })}
                loading={
                  stateMutation.isPending &&
                  stateMutation.variables.uuid === uuid
                }
                onClick={() => cancelTransaction(transaction)}
              />
            )}
            {can('DELETE', 'TRANSACTION') && isPlanned && (
              <Popconfirm
                title={t('transactions.delete.title')}
                description={t('transactions.delete.description', {
                  description,
                })}
                okText={t('common.delete')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
                onConfirm={() => removeTransaction(uuid)}
              >
                <IconActionButton
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  label={t('transactions.actions.delete', {
                    description,
                  })}
                  loading={
                    deleteMutation.isPending &&
                    deleteMutation.variables === uuid
                  }
                />
              </Popconfirm>
            )}
          </Space>
        );
      },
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
      locale={{ emptyText: t('transactions.empty') }}
    />
  );
};
