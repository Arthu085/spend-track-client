import dayjs from 'dayjs';
import { DATE_ONLY_FORMAT } from '@/shared/date/date-only';
import { centsToMoney } from '@/shared/money/money';

export interface ImportedCardPurchase {
  description: string;
  amount: string;
  purchaseDate: string;
  installmentCount: number;
}

export interface CardStatementImport {
  purchases: ImportedCardPurchase[];
  skippedRows: number;
}

export interface StatementInstallment {
  description: string;
  installmentCents: number;
  date: string;
  number: number;
  count: number;
}

export const purchaseOfInstallment = ({
  description,
  installmentCents,
  date,
  number,
  count,
}: StatementInstallment): ImportedCardPurchase => ({
  description,
  amount: centsToMoney(installmentCents * count),
  purchaseDate: dayjs(date)
    .subtract(number - 1, 'month')
    .format(DATE_ONLY_FORMAT),
  installmentCount: count,
});
