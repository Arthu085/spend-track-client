import { PlusOutlined } from '@ant-design/icons';
import { Button, Card, Flex } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { usePreferences } from '@/modules/preferences/infra/preferences.queries';
import { PageLoader } from '@/shared/components/page-loader';
import { todayDateOnly } from '@/shared/date/date-only';
import { MonthNavigator } from '@/shared/date/month-navigator';
import {
  monthDateRange,
  type MonthRef,
  monthRefOfDate,
  shiftMonth,
} from '@/shared/date/month-ref';
import { useMonthParam } from '@/shared/date/use-month-param';
import { useModalTarget } from '@/shared/forms/use-modal-target';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListParams } from '@/shared/list/use-list-params';
import { useListSorting } from '@/shared/list/use-list-sorting';
import { PrintReportButton } from '@/shared/reports/print-report-button';
import { transactionFiltersShape } from '../../domain/transaction-form.schemas';
import {
  type Transaction,
  transactionSortBySchema,
} from '../../domain/transaction.schema';
import { transactionsReportFormOf } from '../../domain/transactions-report';
import { useTransactions } from '../../infra/transactions.queries';
import { CompleteTransactionModal } from '../components/complete-transaction.modal';
import { transactionFormDependencies } from '../components/transaction-form.dependencies';
import { TransactionFormModal } from '../components/transaction-form.modal';
import { TransactionsFilters } from '../components/transactions-filters';
import { TransactionsReportModal } from '../components/transactions-report.modal';
import { TransactionsTable } from '../components/transactions-table';

interface TransactionsOfMonthProps {
  month: MonthRef;
  currentMonth: MonthRef;
  onMonthChange: (month: MonthRef) => void;
}

const TransactionsOfMonth = ({
  month,
  currentMonth,
  onMonthChange,
}: TransactionsOfMonthProps) => {
  const { t } = useTranslation();
  const can = useCan();
  const listParams = useListParams(transactionFiltersShape);
  const listSorting = useListSorting(transactionSortBySchema);
  const { page, limit, filters } = listParams;
  const transactionsQuery = useTransactions({
    page,
    limit,
    ...monthDateRange(month),
    ...filters,
    ...listSorting.sorting,
  });
  const editor = useModalTarget<Transaction>();
  const completing = useModalTarget<Transaction>();
  const [printing, setPrinting] = useState(false);

  return (
    <Flex vertical gap="middle">
      <ListPageHeader
        title={t('transactions.title')}
        primaryAction={
          can('CREATE', 'TRANSACTION', transactionFormDependencies) && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => editor.show()}
            >
              {t('transactions.create.title')}
            </Button>
          )
        }
        secondaryActions={
          <PrintReportButton onClick={() => setPrinting(true)} />
        }
      />
      <Card>
        <MonthNavigator
          value={month}
          current={currentMonth}
          onChange={onMonthChange}
        />
      </Card>
      <TransactionsFilters listParams={listParams} />
      <TransactionsTable
        query={transactionsQuery}
        listParams={listParams}
        listSorting={listSorting}
        onEdit={editor.show}
        onComplete={completing.show}
      />
      <TransactionFormModal
        open={editor.open}
        transaction={editor.target}
        onClose={editor.close}
      />
      <CompleteTransactionModal
        open={completing.open}
        transaction={completing.target}
        onClose={completing.close}
      />
      <TransactionsReportModal
        open={printing}
        initialValues={transactionsReportFormOf(month, filters)}
        onClose={() => setPrinting(false)}
      />
    </Flex>
  );
};

export const TransactionsPage = () => {
  const [selectedMonth, setMonth] = useMonthParam();
  const { data: preferences, isPending } = usePreferences();
  const currentMonth = monthRefOfDate(todayDateOnly());

  if (!selectedMonth && isPending) {
    return <PageLoader />;
  }

  const defaultMonth =
    preferences?.defaultMonth === 'NEXT'
      ? shiftMonth(currentMonth, 1)
      : currentMonth;

  return (
    <TransactionsOfMonth
      month={selectedMonth ?? defaultMonth}
      currentMonth={currentMonth}
      onMonthChange={setMonth}
    />
  );
};
