import type { CardStatementImport } from './card-statement';
import { parseNubankStatement } from './nubank-statement';

export const statementBankIds = ['NUBANK'] as const;

export type StatementBankId = (typeof statementBankIds)[number];

interface StatementBank {
  name: string;
  parse: (text: string) => CardStatementImport | undefined;
}

export const statementBanks: Record<StatementBankId, StatementBank> = {
  NUBANK: { name: 'Nubank', parse: parseNubankStatement },
};

export const DEFAULT_STATEMENT_BANK: StatementBankId = 'NUBANK';
