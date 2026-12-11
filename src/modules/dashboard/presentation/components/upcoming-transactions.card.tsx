import { CheckOutlined } from '@ant-design/icons';
import {
  Badge,
  Button,
  Empty,
  Flex,
  type TableColumnsType,
  Typography,
} from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import {
  type CompletableTransaction,
  CompleteTransactionModal,
} from '@/modules/transactions/presentation/components/complete-transaction.modal';
import { ConfirmPendingTransactionsModal } from '@/modules/transactions/presentation/components/confirm-pending-transactions.modal';
import { TransactionAmount } from '@/modules/transactions/presentation/components/transaction-amount';
import { EqualHeightCard } from '@/shared/components/equal-height-card';
import { IconActionButton } from '@/shared/components/icon-action-button';
import { useModalTarget } from '@/shared/forms/use-modal-target';
import type {
  DashboardPeriod,
  DashboardUpcoming,
} from '../../domain/dashboard.schema';
import { CollapsibleCard } from './collapsible-card';
import { transactionsOfMonth } from './month-links';
import { PlannedDate } from './planned-date';
import { ResponsiveTable } from './responsive-table';

interface UpcomingTransactionsCardProps {
  period: DashboardPeriod;
  upcoming: DashboardUpcoming[];
  upcomingCount: number;
}

export const UpcomingTransactionsCard = ({
  period,
  upcoming,
  upcomingCount,
}: UpcomingTransactionsCardProps) => {
  const { t } = useTranslation();
  const can = useCan();
  const canComplete = can('UPDATE', 'TRANSACTION');
  const completing = useModalTarget<CompletableTransaction>();
  const [confirmingPending, setConfirmingPending] = useState(false);

  const route = ({
    category,
    account,
    destinationAccount,
  }: DashboardUpcoming) =>
    category ? (
      <Badge color={category.color ?? undefined} text={category.name} />
    ) : (
      destinationAccount &&
      t('transactions.transferRoute', {
        from: account.name,
        to: destinationAccount.name,
      })
    );

  const completeAction = ({ uuid, description }: DashboardUpcoming) => (
    <IconActionButton
      size="small"
      icon={<CheckOutlined />}
      label={t('transactions.actions.complete', { description })}
      onClick={() => completing.show({ uuid, description })}
    />
  );

  const columns: TableColumnsType<DashboardUpcoming> = [
    {
      title: t('transactions.fields.date'),
      dataIndex: 'date',
      render: (_, { date, overdue }) => (
        <PlannedDate date={date} overdue={overdue} />
      ),
    },
    {
      title: t('transactions.fields.description'),
      dataIndex: 'description',
      render: (_, transaction) => (
        <Flex vertical>
          {transaction.description}
          <Typography.Text type="secondary">
            {route(transaction)}
          </Typography.Text>
        </Flex>
      ),
    },
    {
      title: t('transactions.fields.amount'),
      dataIndex: 'amount',
      align: 'right',
      render: (_, transaction) => (
        <TransactionAmount transaction={transaction} />
      ),
    },
    ...(canComplete
      ? [
          {
            title: t('transactions.fields.actions'),
            key: 'actions',
            render: (_: unknown, transaction: DashboardUpcoming) =>
              completeAction(transaction),
          },
        ]
      : []),
  ];

  return (
    <CollapsibleCard
      card="UPCOMING_TRANSACTIONS"
      title={t('dashboard.upcoming.title')}
      component={EqualHeightCard}
      extra={
        can('READ', 'TRANSACTION') && (
          <Link to={transactionsOfMonth(period)}>
            {t('dashboard.upcoming.viewAll')}
          </Link>
        )
      }
    >
      {upcoming.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t('dashboard.upcoming.empty')}
        />
      ) : (
        <Flex vertical gap="small">
          <Flex justify="space-between" align="center" gap="small" wrap>
            <Typography.Text type="secondary">
              {t('dashboard.upcoming.hint')}
            </Typography.Text>
            {can('CREATE', 'TRANSACTION') && (
              <Button
                icon={<CheckOutlined />}
                onClick={() => {
                  setConfirmingPending(true);
                }}
              >
                {t('transactions.confirmPending.open')}
              </Button>
            )}
          </Flex>
          <ResponsiveTable
            columns={columns}
            dataSource={upcoming}
            compactRow={(transaction) => ({
              title: transaction.description,
              description: route(transaction),
              amount: <TransactionAmount transaction={transaction} />,
              action: canComplete && completeAction(transaction),
              extra: (
                <PlannedDate
                  date={transaction.date}
                  overdue={transaction.overdue}
                />
              ),
            })}
          />
          {upcomingCount > upcoming.length && (
            <Typography.Text type="secondary">
              {t('dashboard.upcoming.partial', {
                shown: upcoming.length,
                count: upcomingCount,
              })}
            </Typography.Text>
          )}
        </Flex>
      )}
      <CompleteTransactionModal
        open={completing.open}
        transaction={completing.target}
        onClose={completing.close}
      />
      <ConfirmPendingTransactionsModal
        open={confirmingPending}
        until={period.endDate}
        onClose={() => {
          setConfirmingPending(false);
        }}
      />
    </CollapsibleCard>
  );
};
