import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@/core/i18n/i18n.config';
import { getSubjectLabel } from '../ability-labels';

const financialSubjectLabels = {
  'pt-BR': {
    ACCOUNT: 'Contas',
    TRANSACTION: 'Transações',
    TRANSACTION_CATEGORY: 'Categorias de transação',
    RECURRENCE: 'Recorrências',
    CREDIT_CARD: 'Cartões de crédito',
    INVESTMENT: 'Investimentos',
    BUDGET: 'Orçamentos',
    DASHBOARD: 'Painel',
  },
  en: {
    ACCOUNT: 'Accounts',
    TRANSACTION: 'Transactions',
    TRANSACTION_CATEGORY: 'Transaction categories',
    RECURRENCE: 'Recurrences',
    CREDIT_CARD: 'Credit cards',
    INVESTMENT: 'Investments',
    BUDGET: 'Budgets',
    DASHBOARD: 'Dashboard',
  },
};

describe('getSubjectLabel', () => {
  afterEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  it.each(Object.entries(financialSubjectLabels))(
    'translates the financial subjects in %s',
    async (language, labels) => {
      await i18n.changeLanguage(language);

      for (const [subject, label] of Object.entries(labels)) {
        expect(getSubjectLabel({ subject })).toBe(label);
      }
    },
  );

  it('prefers the label sent by the API', () => {
    expect(
      getSubjectLabel({ subject: 'BUDGET', subjectLabel: 'Metas mensais' }),
    ).toBe('Metas mensais');
  });
});
