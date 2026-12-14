import dayjs from 'dayjs';
import { DATE_ONLY_FORMAT } from '@/shared/date/date-only';
import { moneyToCents } from '@/shared/money/money';
import {
  type CardStatementImport,
  type ImportedCardPurchase,
  purchaseOfInstallment,
} from './card-statement';
import { parseCsv } from './csv';

const HEADER = ['date', 'title', 'amount'];
const INSTALLMENT_TITLE = /^(.*\S)\s+-\s+parcela\s+(\d+)\/(\d+)$/i;
const BRAZILIAN_AMOUNT = /^(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d{1,2}))?$/;

const isDateOnly = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  dayjs(value).format(DATE_ONLY_FORMAT) === value;

const parseAmountCents = (value: string): number | undefined => {
  const match = BRAZILIAN_AMOUNT.exec(value.trim());

  if (!match) {
    return undefined;
  }

  const [, integer, decimals = '0'] = match;

  return moneyToCents(`${integer.replaceAll('.', '')}.${decimals}`);
};

const isHeader = (row: readonly string[]) =>
  row.length === HEADER.length &&
  row.every((field, index) => field.trim().toLowerCase() === HEADER[index]);

const purchaseOfRow = ([
  date = '',
  title = '',
  amount = '',
]: readonly string[]): ImportedCardPurchase | undefined => {
  const installment = INSTALLMENT_TITLE.exec(title.trim());
  const installmentCents = parseAmountCents(amount);

  if (!installment || !installmentCents || !isDateOnly(date.trim())) {
    return undefined;
  }

  const [, description, number, count] = installment;

  if (Number(number) < 1 || Number(number) > Number(count)) {
    return undefined;
  }

  return purchaseOfInstallment({
    description,
    installmentCents,
    date: date.trim(),
    number: Number(number),
    count: Number(count),
  });
};

export const parseNubankStatement = (
  text: string,
): CardStatementImport | undefined => {
  const [header, ...rows] = parseCsv(text);

  if (!header || !isHeader(header)) {
    return undefined;
  }

  const purchases = rows.flatMap((row) => purchaseOfRow(row) ?? []);

  return { purchases, skippedRows: rows.length - purchases.length };
};
