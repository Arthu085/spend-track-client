import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import { beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { z } from 'zod';
import { getApiErrorMessage, getHttpStatus } from '@/core/http/api-error';
import { httpClient } from '@/core/http/http-client';
import i18n from '@/core/i18n/i18n.config';
import { login } from '@/modules/auth/infra/auth.api';
import {
  createAccount,
  deleteAccount,
  fetchAccounts,
  fetchAccountsReport,
  updateAccount,
  updateAccountStatus,
} from '@/modules/accounts/infra/accounts.api';
import {
  createTransactionCategory,
  deleteTransactionCategory,
  fetchTransactionCategories,
  updateTransactionCategory,
  updateTransactionCategoryStatus,
} from '@/modules/transaction-categories/infra/transaction-categories.api';
import {
  cancelCreditCardPayment,
  createCreditCard,
  createCreditCardPurchase,
  createCreditCardPurchaseBatch,
  createCreditCardRefund,
  fetchCreditCardInvoice,
  fetchCreditCardInvoices,
  fetchCreditCardPendingOperations,
  fetchCreditCardPurchases,
  fetchCreditCardPurchasesReport,
  fetchCreditCards,
  fetchCreditCardsReport,
  payCreditCardInvoice,
  recordHistoricalSettlement,
  updateCreditCardStatus,
} from '@/modules/credit-cards/infra/credit-cards.api';
import {
  createInvestment,
  createInvestmentMovement,
  deleteInvestment,
  fetchInvestmentMovements,
  fetchInvestmentPendingOperations,
  fetchInvestments,
  fetchInvestmentsReport,
  updateInvestmentMovementState,
  updateInvestmentStatus,
} from '@/modules/investments/infra/investments.api';
import {
  acceptAdditionalContribution,
  confirmRecurrenceOccurrence,
  createRecurrence,
  endRecurrence,
  fetchRecurrences,
  fetchRecurrencesReport,
  fetchRecurrenceOccurrences,
  updateRecurrence,
  updateRecurrenceState,
} from '@/modules/recurrences/infra/recurrences.api';
import { centsToMoney, moneyToCents } from '@/shared/money/money';
import { DATE_ONLY_FORMAT, todayDateOnly } from '@/shared/date/date-only';
import { fetchDashboard } from '@/modules/dashboard/infra/dashboard.api';
import { simulateMonths } from '@/modules/simulations/infra/simulations.api';
import { hasBudget } from '@/modules/budgets/domain/budget.schema';
import {
  createBudget,
  deleteBudget,
  fetchBudget,
  updateBudget,
} from '@/modules/budgets/infra/budgets.api';
import {
  confirmTransactionsInChunks,
  createTransaction,
  deleteTransaction,
  fetchPendingConfirmations,
  fetchTransaction,
  fetchTransactions,
  fetchTransactionsReport,
  updateTransaction,
  updateTransactionState,
} from '@/modules/transactions/infra/transactions.api';
import {
  fetchPreferences,
  updatePreferences,
} from '@/modules/preferences/infra/preferences.api';
import '../../../test/integration/context';

const expectStatus = async (request: Promise<unknown>, status: number) => {
  await expect(request).rejects.toSatisfy(
    (error: unknown) => getHttpStatus(error) === status,
  );
};

const today = () => dayjs(todayDateOnly());
const daysFromToday = (days: number) =>
  today().add(days, 'day').format(DATE_ONLY_FORMAT);

const newAccount = async (name: string, openingBalanceDate = '2025-01-01') =>
  (
    await createAccount({
      name,
      type: 'CHECKING',
      openingBalance: '5000.00',
      openingBalanceDate,
      isDefault: false,
    })
  ).data;

describe('real backend finance contracts', () => {
  const backend = inject('backend');

  beforeAll(async () => {
    await i18n.changeLanguage('en');
    httpClient.defaults.baseURL = backend.baseURL;
    httpClient.defaults.adapter = 'xhr';
  });

  beforeEach(async () => {
    httpClient.clearCsrfToken();
    await login(backend.user);
  });

  it('keeps preferences per user and reflects them on the dashboard', async () => {
    const initial = await fetchPreferences();

    expect(initial.spendingPerspective).toBe('PURCHASE_DATE');
    expect(initial.collapsedDashboardCards).toEqual([]);

    const updated = await updatePreferences({
      spendingPerspective: 'INVOICE_MONTH',
      collapsedDashboardCards: ['BUDGET', 'INVESTMENTS'],
    });

    expect(updated.data.spendingPerspective).toBe('INVOICE_MONTH');
    expect(updated.data.collapsedDashboardCards).toEqual([
      'BUDGET',
      'INVESTMENTS',
    ]);
    expect((await fetchDashboard()).perspective).toBe('INVOICE_MONTH');

    await login(backend.admin);
    const adminPreferences = await fetchPreferences();
    expect(adminPreferences.spendingPerspective).toBe('PURCHASE_DATE');
    expect(adminPreferences.collapsedDashboardCards).toEqual([]);

    await login(backend.user);
    await updatePreferences({
      spendingPerspective: 'PURCHASE_DATE',
      collapsedDashboardCards: [],
    });
  });

  it('shows every validation message of a rejected finance form', async () => {
    try {
      await httpClient.post('/accounts', {
        name: 'Contract invalid account',
        type: 'CHECKING',
        openingBalance: 'not-an-amount',
        openingBalanceDate: 'not-a-date',
      });
    } catch (error) {
      expect(getHttpStatus(error)).toBe(400);

      if (!isAxiosError(error)) {
        throw error;
      }

      const { message } = z
        .object({ message: z.array(z.string().min(1)).min(2) })
        .parse(error.response?.data);

      expect(getApiErrorMessage(error)).toBe(message.join('; '));

      return;
    }

    throw new Error('Expected the API to reject the invalid account.');
  });

  it('manages accounts with exact amounts and hides them from other users', async () => {
    const created = await createAccount({
      name: 'Contract checking',
      type: 'CHECKING',
      openingBalance: '1020.80',
      openingBalanceDate: '2026-10-01',
      isDefault: true,
    });

    expect(created.data.openingBalance).toBe('1020.80');
    expect(created.data.isDefault).toBe(true);

    const wallet = await createAccount({
      name: 'Contract wallet',
      type: 'CASH',
      openingBalance: '-20.50',
      openingBalanceDate: '2026-10-01',
      isDefault: false,
    });
    const dashboard = await fetchDashboard({ year: 2030, month: 1 });

    expect(dashboard.period).toMatchObject({
      year: 2030,
      month: 1,
      timing: 'FUTURE',
    });
    expect(dashboard.balances.actual).toBe('1000.30');
    expect(
      (await updateAccount({ uuid: wallet.data.uuid, name: 'Contract cash' }))
        .data.name,
    ).toBe('Contract cash');

    await login(backend.admin);
    expect((await fetchAccounts()).meta.total).toBe(0);
    await expectStatus(deleteAccount(created.data.uuid), 404);

    await login(backend.user);
    expect(
      (
        await updateAccountStatus({
          uuid: created.data.uuid,
          status: 'INACTIVE',
        })
      ).data.isDefault,
    ).toBe(false);
    expect(
      (await fetchAccounts({ status: 'INACTIVE' })).data.map(
        ({ uuid }) => uuid,
      ),
    ).toEqual([created.data.uuid]);
    await deleteAccount(created.data.uuid);
    await deleteAccount(wallet.data.uuid);
    expect((await fetchDashboard()).accounts).toEqual([]);
  });

  it('sorts every financial listing on the server before pagination', async () => {
    const created = [];

    for (const openingBalance of ['10.00', '30.00', '20.00']) {
      created.push(
        (
          await createAccount({
            name: `Contract sorting ${openingBalance}`,
            type: 'CHECKING',
            openingBalance,
            openingBalanceDate: '2026-10-01',
            isDefault: false,
          })
        ).data,
      );
    }

    const investment = (
      await createInvestment({
        name: 'Contract sorting reserve',
        type: 'RESERVE',
        targetAmount: null,
      })
    ).data;

    try {
      for (const sortOrder of ['ASC', 'DESC'] as const) {
        const params = { sortBy: 'openingBalance', sortOrder } as const;
        const all = (await fetchAccounts({ ...params, limit: 50 })).data;
        const cents = all.map(({ openingBalance }) =>
          moneyToCents(openingBalance),
        );
        const first = await fetchAccounts({ ...params, page: 1, limit: 1 });
        const second = await fetchAccounts({ ...params, page: 2, limit: 1 });

        expect(cents).toEqual(
          [...cents].sort((a, b) => (sortOrder === 'ASC' ? a - b : b - a)),
        );
        expect([...first.data, ...second.data].map(({ uuid }) => uuid)).toEqual(
          all.slice(0, 2).map(({ uuid }) => uuid),
        );
      }

      const categories = await fetchTransactionCategories({
        sortBy: 'scope',
        limit: 50,
      });

      expect(categories.data[0].scope).toBe('GLOBAL');
      await fetchCreditCards({ sortBy: 'creditLimit', sortOrder: 'DESC' });
      await fetchCreditCardPurchases({ sortBy: 'category' });
      await fetchInvestments({ sortBy: 'type', sortOrder: 'DESC' });
      await fetchInvestmentMovements(investment.uuid, {
        sortBy: 'amount',
        sortOrder: 'DESC',
      });
      await fetchTransactions({ sortBy: 'account' });
      await fetchRecurrences({ sortBy: 'state', sortOrder: 'DESC' });
    } finally {
      await deleteInvestment(investment.uuid);

      for (const { uuid } of created) {
        await deleteAccount(uuid);
      }
    }
  });

  it('lists global categories and keeps personal ones private', async () => {
    const globals = await fetchTransactionCategories({
      kind: 'EXPENSE',
      limit: 5,
    });
    const globalTransactionCategory = globals.data.find(
      ({ scope }) => scope === 'GLOBAL',
    );

    expect(globals.data).toHaveLength(5);
    expect(globals.meta).toMatchObject({ page: 1, limit: 5 });
    expect(globals.meta.total).toBeGreaterThanOrEqual(11);

    expect(globalTransactionCategory).toBeDefined();
    if (!globalTransactionCategory) {
      throw new Error('The backend did not seed global categories.');
    }

    await expectStatus(
      updateTransactionCategory({
        uuid: globalTransactionCategory.uuid,
        name: 'Renamed',
      }),
      403,
    );

    const created = await createTransactionCategory({
      name: 'Contract pets',
      kind: 'EXPENSE',
      color: '#13C2C2',
    });

    expect(created.data.scope).toBe('PERSONAL');
    expect(created.data.color).toBe('#13C2C2');

    await login(backend.admin);
    expect(
      (await fetchTransactionCategories({ limit: 50 })).data.some(
        ({ uuid }) => uuid === created.data.uuid,
      ),
    ).toBe(false);
    await expectStatus(
      updateTransactionCategoryStatus({
        uuid: created.data.uuid,
        status: 'INACTIVE',
      }),
      404,
    );

    await login(backend.user);
    expect(
      (
        await updateTransactionCategoryStatus({
          uuid: created.data.uuid,
          status: 'INACTIVE',
        })
      ).data.status,
    ).toBe('INACTIVE');

    expect(
      (await deleteTransactionCategory(created.data.uuid)).data,
    ).toBeNull();
    expect(
      (
        await fetchTransactionCategories({ status: 'INACTIVE', limit: 50 })
      ).data.some(({ uuid }) => uuid === created.data.uuid),
    ).toBe(false);
  });

  it('records transactions that move balances only when completed', async () => {
    const checking = await createAccount({
      name: 'Contract transactions checking',
      type: 'CHECKING',
      openingBalance: '1000.00',
      openingBalanceDate: '2030-01-01',
      isDefault: false,
    });
    const savings = await createAccount({
      name: 'Contract transactions savings',
      type: 'SAVINGS',
      openingBalance: '0.00',
      openingBalanceDate: '2030-01-01',
      isDefault: false,
    });
    const expenseCategory = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];
    const month = { year: 2030, month: 1 };
    const balanceOf = async (uuid: string) =>
      (await fetchDashboard(month)).accounts.find(
        (account) => account.uuid === uuid,
      );

    const rent = await createTransaction({
      type: 'EXPENSE',
      description: 'Contract rent',
      amount: '250.40',
      date: '2030-01-10',
      state: 'PLANNED',
      accountUuid: checking.data.uuid,
      categoryUuid: expenseCategory.uuid,
    });

    expect(rent.data).toMatchObject({ state: 'PLANNED', completedOn: null });
    expect(await balanceOf(checking.data.uuid)).toMatchObject({
      actualBalance: '1000.00',
      projectedBalance: '749.60',
    });
    expect((await fetchDashboard(month)).expenses).toEqual({
      total: '250.40',
      completed: '0.00',
      pending: '250.40',
    });

    const completed = await updateTransactionState({
      uuid: rent.data.uuid,
      state: 'COMPLETED',
      completedOn: '2030-01-11',
    });

    expect(completed.data.completedOn).toBe('2030-01-11');
    expect(await balanceOf(checking.data.uuid)).toMatchObject({
      actualBalance: '749.60',
    });
    await expectStatus(
      updateTransaction({ uuid: rent.data.uuid, amount: '1.00' }),
      409,
    );
    await expectStatus(deleteTransaction(rent.data.uuid), 409);

    await createTransaction({
      type: 'TRANSFER',
      description: 'Contract reserve',
      amount: '100.00',
      date: '2030-01-12',
      state: 'COMPLETED',
      accountUuid: checking.data.uuid,
      destinationAccountUuid: savings.data.uuid,
    });

    const dashboard = await fetchDashboard(month);

    expect(dashboard.expenses).toEqual({
      total: '250.40',
      completed: '250.40',
      pending: '0.00',
    });
    expect(dashboard.upcomingCount).toBe(0);
    expect(await balanceOf(savings.data.uuid)).toMatchObject({
      actualBalance: '100.00',
    });
    expect(
      (
        await fetchTransactions({
          from: '2030-01-01',
          to: '2030-01-31',
          accountUuid: savings.data.uuid,
        })
      ).meta.total,
    ).toBe(1);

    await login(backend.admin);
    await expectStatus(fetchTransaction(rent.data.uuid), 404);

    await login(backend.user);
    await expectStatus(deleteAccount(checking.data.uuid), 409);
    expect(
      (
        await updateTransactionState({
          uuid: rent.data.uuid,
          state: 'CANCELED',
        })
      ).data.state,
    ).toBe('CANCELED');
    expect(await balanceOf(checking.data.uuid)).toMatchObject({
      actualBalance: '900.00',
    });

    for (const { uuid } of [checking.data, savings.data]) {
      await updateAccountStatus({ uuid, status: 'INACTIVE' });
    }
  });
  it('records card purchases on invoices and pays them from an account', async () => {
    const checking = await createAccount({
      name: 'Contract card payer',
      type: 'CHECKING',
      openingBalance: '1000.00',
      openingBalanceDate: '2031-01-01',
      isDefault: false,
    });
    const expenseCategory = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];
    const card = await createCreditCard({
      name: 'Contract card',
      creditLimit: '5000.00',
      closingDay: 5,
      dueDay: 12,
      isDefault: false,
    });

    const purchase = await createCreditCardPurchase({
      cardUuid: card.data.uuid,
      categoryUuid: expenseCategory.uuid,
      description: 'Contract shoes',
      amount: '100.00',
      purchaseDate: '2031-10-29',
      installmentCount: 3,
    });

    expect(
      purchase.data.installments.map(({ amount, invoice }) => [
        amount,
        invoice.referenceMonth,
      ]),
    ).toEqual([
      ['33.34', '2031-11-01'],
      ['33.33', '2031-12-01'],
      ['33.33', '2032-01-01'],
    ]);
    expect(
      (
        await fetchCreditCardPurchases({
          cardUuid: card.data.uuid,
          from: '2031-10-01',
          to: '2031-10-31',
        })
      ).meta.total,
    ).toBe(1);
    expect(
      (await fetchCreditCardInvoices(card.data.uuid)).data.map(
        ({ total }) => total,
      ),
    ).toEqual(['33.33', '33.33', '33.34']);

    const november = purchase.data.installments[0].invoice;

    expect(
      (await fetchDashboard({ year: 2031, month: 10 })).expenses.total,
    ).toBe('33.34');
    await updatePreferences({ spendingPerspective: 'INVOICE_MONTH' });
    expect(
      (await fetchDashboard({ year: 2031, month: 11 })).creditCards,
    ).toMatchObject({ spending: '33.34' });
    await updatePreferences({ spendingPerspective: 'PURCHASE_DATE' });

    await expectStatus(
      payCreditCardInvoice({
        invoiceUuid: november.uuid,
        accountUuid: checking.data.uuid,
        amount: '33.35',
        paidOn: '2031-11-12',
      }),
      422,
    );

    await expectStatus(
      payCreditCardInvoice({
        invoiceUuid: november.uuid,
        accountUuid: checking.data.uuid,
        amount: '1.00',
        paidOn: '2030-12-31',
      }),
      422,
    );

    const payment = await payCreditCardInvoice({
      invoiceUuid: november.uuid,
      accountUuid: checking.data.uuid,
      amount: '33.34',
      paidOn: '2031-11-12',
    });
    const paid = await fetchCreditCardInvoice(november.uuid);

    expect(paid).toMatchObject({ outstanding: '0.00', status: 'OPEN' });
    expect(paid.chargeEntries[0]).toMatchObject({
      installmentNumber: 1,
      installmentCount: 3,
    });

    const refund = await createCreditCardRefund({
      purchaseUuid: purchase.data.uuid,
      amount: '10.00',
      date: '2031-11-20',
    });

    expect(refund.data.invoice.referenceMonth).toBe('2031-12-01');
    expect(
      (
        await cancelCreditCardPayment({
          invoiceUuid: november.uuid,
          paymentUuid: payment.data.uuid,
        })
      ).data.canceledAt,
    ).not.toBeNull();

    await login(backend.admin);
    await expectStatus(fetchCreditCardInvoice(november.uuid), 404);

    await login(backend.user);
    await updateAccountStatus({ uuid: checking.data.uuid, status: 'INACTIVE' });
  });

  it('records a batch of card purchases together or not at all', async () => {
    const expenseCategory = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];
    const card = await createCreditCard({
      name: 'Contract batch card',
      creditLimit: '5000.00',
      closingDay: 3,
      dueDay: 10,
      isDefault: false,
    });
    const purchase = {
      cardUuid: card.data.uuid,
      categoryUuid: expenseCategory.uuid,
      description: 'Contract batch',
      amount: '1680.00',
      purchaseDate: '2031-10-03',
      installmentCount: 10,
    };

    await expectStatus(
      createCreditCardPurchaseBatch({
        purchases: [purchase, { ...purchase, categoryUuid: card.data.uuid }],
      }),
      404,
    );

    const created = await createCreditCardPurchaseBatch({
      purchases: [
        purchase,
        { ...purchase, amount: '10.00', installmentCount: 1 },
      ],
    });

    expect(created.data.map(({ amount }) => amount)).toEqual([
      '1680.00',
      '10.00',
    ]);
    expect(created.data[0].installments[2].invoice.dueDate).toBe('2032-01-10');
    expect(
      (await fetchCreditCardPurchases({ cardUuid: card.data.uuid })).meta.total,
    ).toBe(2);
  });

  it('asks what to do with planned card charges when archiving a card', async () => {
    const expenseCategory = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];

    const newCardWithCharges = async (name: string) => {
      const card = await createCreditCard({
        name,
        creditLimit: '5000.00',
        closingDay: 5,
        dueDay: 12,
        isDefault: false,
      });

      const recurrence = await createRecurrence({
        type: 'EXPENSE',
        description: `${name} subscription`,
        amount: '10.00',
        frequency: 'MONTHLY',
        startDate: todayDateOnly(),
        creditCardUuid: card.data.uuid,
        categoryUuid: expenseCategory.uuid,
      });

      return { card: card.data.uuid, recurrence: recurrence.data.uuid };
    };

    const kept = await newCardWithCharges('Contract kept card');
    const pending = await fetchCreditCardPendingOperations(kept.card);

    expect(pending.count).toBeGreaterThan(0);
    expect(Number(pending.total)).toBe(pending.count * 10);

    await expectStatus(
      updateCreditCardStatus({ uuid: kept.card, status: 'INACTIVE' }),
      409,
    );

    await updateCreditCardStatus({
      uuid: kept.card,
      status: 'INACTIVE',
      pendingOperations: 'KEEP',
    });

    const { data: planned } = await fetchRecurrenceOccurrences(
      kept.recurrence,
      {
        limit: 1,
      },
    );
    const confirmed = await confirmRecurrenceOccurrence({
      recurrenceUuid: kept.recurrence,
      occurrenceUuid: planned[0].uuid,
    });

    expect(confirmed.data.state).toBe('COMPLETED');
    expect((await fetchCreditCardPendingOperations(kept.card)).count).toBe(
      pending.count - 1,
    );

    const canceled = await newCardWithCharges('Contract canceled card');

    await updateCreditCardStatus({
      uuid: canceled.card,
      status: 'INACTIVE',
      pendingOperations: 'CANCEL',
    });

    expect(await fetchCreditCardPendingOperations(canceled.card)).toEqual({
      count: 0,
      total: '0.00',
    });
    expect(
      (
        await fetchRecurrenceOccurrences(canceled.recurrence, { limit: 50 })
      ).data.every(({ state }) => state === 'CANCELED'),
    ).toBe(true);
    expect(
      (await fetchCreditCards({ status: 'INACTIVE', limit: 50 })).data.map(
        ({ uuid }) => uuid,
      ),
    ).toEqual(expect.arrayContaining([kept.card, canceled.card]));
  });

  it('asks what to do with planned movements when archiving an investment', async () => {
    const checking = await createAccount({
      name: 'Contract investment payer',
      type: 'CHECKING',
      openingBalance: '1000.00',
      openingBalanceDate: '2025-01-01',
      isDefault: false,
    });

    const newInvestmentWithPlans = async (name: string) => {
      const investment = await createInvestment({
        name,
        type: 'RESERVE',
        targetAmount: null,
      });

      const movement = await createInvestmentMovement({
        investmentUuid: investment.data.uuid,
        type: 'CONTRIBUTION',
        accountUuid: checking.data.uuid,
        amount: '100.00',
        date: '2035-03-10',
        state: 'PLANNED',
      });

      return { uuid: investment.data.uuid, movement: movement.data.uuid };
    };

    const kept = await newInvestmentWithPlans('Contract kept reserve');

    expect(await fetchInvestmentPendingOperations(kept.uuid)).toEqual({
      count: 1,
      total: '100.00',
    });
    await expectStatus(
      updateInvestmentStatus({ uuid: kept.uuid, status: 'INACTIVE' }),
      409,
    );

    await updateInvestmentStatus({
      uuid: kept.uuid,
      status: 'INACTIVE',
      pendingOperations: 'KEEP',
    });

    const confirmed = await updateInvestmentMovementState({
      investmentUuid: kept.uuid,
      movementUuid: kept.movement,
      state: 'COMPLETED',
    });

    expect(confirmed.data.state).toBe('COMPLETED');

    const canceled = await newInvestmentWithPlans('Contract canceled reserve');

    await updateInvestmentStatus({
      uuid: canceled.uuid,
      status: 'INACTIVE',
      pendingOperations: 'CANCEL',
    });

    expect(
      (await fetchInvestmentMovements(canceled.uuid)).data[0],
    ).toMatchObject({
      uuid: canceled.movement,
      state: 'CANCELED',
      canceledAt: expect.any(String) as string,
    });
    expect(await fetchInvestmentPendingOperations(canceled.uuid)).toEqual({
      count: 0,
      total: '0.00',
    });
  });

  it('settles an invoice before the opening date without moving the balance', async () => {
    const account = await newAccount('Contract settlement', todayDateOnly());
    const category = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];
    const card = await createCreditCard({
      name: 'Contract settlement card',
      creditLimit: '5000.00',
      closingDay: 5,
      dueDay: 12,
      isDefault: false,
    });
    const purchase = await createCreditCardPurchase({
      cardUuid: card.data.uuid,
      categoryUuid: category.uuid,
      description: 'Contract old purchase',
      amount: '100.00',
      purchaseDate: daysFromToday(-90),
      installmentCount: 1,
    });
    const invoiceUuid = purchase.data.installments[0].invoice.uuid;
    const settlement = {
      invoiceUuid,
      accountUuid: account.uuid,
      amount: '100.00',
      paidOn: daysFromToday(-30),
    };

    const payment = await recordHistoricalSettlement(settlement);

    expect(payment.data.source).toBe('HISTORICAL_SETTLEMENT');
    expect((await fetchCreditCardInvoice(invoiceUuid)).historicalPaid).toBe(
      '100.00',
    );
    await expectStatus(recordHistoricalSettlement(settlement), 422);
    expect(
      (
        await fetchDashboard({
          year: today().year(),
          month: today().month() + 1,
        })
      ).accounts.find(({ uuid }) => uuid === account.uuid)?.actualBalance,
    ).toBe('5000.00');

    await cancelCreditCardPayment({
      invoiceUuid,
      paymentUuid: payment.data.uuid,
    });

    expect((await fetchCreditCardInvoice(invoiceUuid)).historicalPaid).toBe(
      '0.00',
    );
  });

  it('lists pending confirmations and reports each outcome of a bulk confirmation', async () => {
    const account = await newAccount('Contract bulk');
    const category = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];
    const planned = async (description: string, date: string) =>
      (
        await createTransaction({
          type: 'EXPENSE',
          description,
          amount: '10.00',
          date,
          state: 'PLANNED',
          accountUuid: account.uuid,
          categoryUuid: category.uuid,
        })
      ).data;
    const overdue = await planned('Contract overdue', daysFromToday(-3));
    const future = await planned('Contract future', daysFromToday(3));

    const { items } = await fetchPendingConfirmations(daysFromToday(10));
    const itemOf = (uuid: string) => items.find((item) => item.uuid === uuid);

    expect(itemOf(overdue.uuid)).toMatchObject({
      overdue: true,
      future: false,
      confirmable: true,
      blockedReason: null,
      earliestCompletedOn: '2025-01-01',
    });
    expect(itemOf(future.uuid)).toMatchObject({ overdue: false, future: true });

    const missing = '00000000-0000-4000-8000-000000000000';
    const results = await confirmTransactionsInChunks([
      { uuid: overdue.uuid, completedOn: todayDateOnly() },
      { uuid: missing, completedOn: todayDateOnly() },
    ]);

    expect(results.map(({ uuid, outcome }) => [uuid, outcome])).toEqual([
      [overdue.uuid, 'CONFIRMED'],
      [missing, 'FAILED'],
    ]);
    expect(results[1]).toMatchObject({
      message: expect.any(String) as string,
      transaction: null,
    });
    expect(
      await confirmTransactionsInChunks([
        { uuid: overdue.uuid, completedOn: todayDateOnly() },
      ]),
    ).toMatchObject([{ outcome: 'ALREADY_COMPLETED' }]);
  });

  it('creates a month budget once and replaces only an existing one', async () => {
    const month = { year: 2031, month: 3 };
    const limits = (totalLimit: string) => ({
      month,
      payload: { totalLimit, categoryLimits: [] },
    });

    expect(hasBudget(await fetchBudget(month))).toBe(false);
    await expectStatus(updateBudget(limits('900.00')), 404);

    const created = await createBudget(limits('1000.00'));

    expect(created.data).toMatchObject({ ...month, totalLimit: '1000.00' });
    expect(hasBudget(created.data)).toBe(true);
    await expectStatus(createBudget(limits('1100.00')), 409);

    const updated = await updateBudget(limits('1200.50'));

    expect(updated.data.totalLimit).toBe('1200.50');
    expect((await fetchBudget(month)).totalLimit).toBe('1200.50');

    await deleteBudget(month);
    expect(hasBudget(await fetchBudget(month))).toBe(false);
  });

  it('plans a recurring contribution and records an additional one only when accepted', async () => {
    const account = await newAccount('Contract saving');
    const investment = (
      await createInvestment({
        name: 'Contract saving reserve',
        type: 'RESERVE',
        targetAmount: null,
      })
    ).data;
    const recurrence = await createRecurrence({
      type: 'INVESTMENT_CONTRIBUTION',
      description: 'Contract monthly reserve',
      amount: '70.00',
      frequency: 'MONTHLY',
      startDate: todayDateOnly(),
      accountUuid: account.uuid,
      investmentUuid: investment.uuid,
      savingStrategy: {
        minimumRetainedBalance: '200.00',
        additionalContribution: 'REMAINING_SURPLUS',
      },
    });

    expect(recurrence.data).toMatchObject({
      category: null,
      investment: { uuid: investment.uuid },
      savingStrategy: { additionalContribution: 'REMAINING_SURPLUS' },
    });
    expect(
      (await fetchRecurrenceOccurrences(recurrence.data.uuid)).data[0]
        .movementUuid,
    ).toEqual(expect.any(String));

    const month = { year: today().year(), month: today().month() + 1 };
    const planOf = async () =>
      (await fetchDashboard(month)).investments.savingPlans.find(
        (plan) => plan.recurrence.uuid === recurrence.data.uuid,
      );

    expect(await planOf()).toMatchObject({
      account: { uuid: account.uuid },
      additional: null,
      canAcceptAdditional: true,
    });

    const nextMonth = today().add(1, 'month').startOf('month');
    const additional = {
      recurrenceUuid: recurrence.data.uuid,
      amount: '50.00',
    };

    await expectStatus(
      acceptAdditionalContribution({
        ...additional,
        year: nextMonth.year(),
        month: nextMonth.month() + 1,
        date: nextMonth.format(DATE_ONLY_FORMAT),
        state: 'COMPLETED',
      }),
      422,
    );

    const accepted = await acceptAdditionalContribution({
      ...additional,
      ...month,
      date: todayDateOnly(),
      state: 'PLANNED',
    });

    expect(accepted.data).toMatchObject({
      contributionKind: 'ADDITIONAL',
      state: 'PLANNED',
    });
    expect(await planOf()).toMatchObject({
      additional: { movementUuid: accepted.data.uuid, amount: '50.00' },
      canAcceptAdditional: false,
    });
    expect(
      (await fetchInvestmentMovements(investment.uuid, { limit: 50 })).data.map(
        ({ contributionKind }) => contributionKind,
      ),
    ).toContain('MANDATORY');

    await updateInvestmentMovementState({
      investmentUuid: investment.uuid,
      movementUuid: accepted.data.uuid,
      state: 'CANCELED',
    });

    expect(await planOf()).toMatchObject({
      additional: null,
      canAcceptAdditional: true,
    });

    const cleared = await updateRecurrence({
      uuid: recurrence.data.uuid,
      scope: 'FUTURE',
      description: 'Contract monthly reserve',
      savingStrategy: null,
      notes: null,
    });

    expect(cleared.data.savingStrategy).toBeNull();
    expect(await planOf()).toBeUndefined();
  });
  it('recalculates shared-account suggestions and rejects stale acceptance unless explicitly overridden', async () => {
    const account = await newAccount('Shared saving source');
    const investment = (
      await createInvestment({
        name: 'Shared savings',
        type: 'RESERVE',
        targetAmount: null,
      })
    ).data;
    const createPlan = (description: string) =>
      createRecurrence({
        type: 'INVESTMENT_CONTRIBUTION',
        description,
        amount: '70.00',
        frequency: 'MONTHLY',
        startDate: todayDateOnly(),
        accountUuid: account.uuid,
        investmentUuid: investment.uuid,
        savingStrategy: {
          minimumRetainedBalance: '200.00',
          additionalContribution: 'REMAINING_SURPLUS',
        },
      });
    const first = (await createPlan('First shared plan')).data;
    const second = (await createPlan('Second shared plan')).data;
    const month = { year: today().year(), month: today().month() + 1 };
    const plans = async () =>
      (await fetchDashboard(month)).investments.savingPlans;
    const before = await plans();
    const firstSuggestion = before.find(
      (plan) => plan.recurrence.uuid === first.uuid,
    )?.suggestedAdditional;
    const secondSuggestion = before.find(
      (plan) => plan.recurrence.uuid === second.uuid,
    )?.suggestedAdditional;
    expect(firstSuggestion).toBeDefined();
    expect(secondSuggestion).toBeDefined();
    if (!firstSuggestion || !secondSuggestion)
      throw new Error('Missing saving plan');
    const firstAmount = centsToMoney(
      Math.min(10000, moneyToCents(firstSuggestion)),
    );
    const payload = {
      ...month,
      date: todayDateOnly(),
      state: 'PLANNED' as const,
    };
    await acceptAdditionalContribution({
      ...payload,
      recurrenceUuid: first.uuid,
      amount: firstAmount,
    });
    const updated = (await plans()).find(
      (plan) => plan.recurrence.uuid === second.uuid,
    );
    expect(updated?.suggestedAdditional).toBe(
      centsToMoney(moneyToCents(secondSuggestion) - moneyToCents(firstAmount)),
    );
    await expectStatus(
      acceptAdditionalContribution({
        ...payload,
        recurrenceUuid: second.uuid,
        amount: secondSuggestion,
      }),
      409,
    );
    expect(
      (await plans()).find((plan) => plan.recurrence.uuid === second.uuid)
        ?.additional,
    ).toBeNull();
    const override = await acceptAdditionalContribution({
      ...payload,
      recurrenceUuid: second.uuid,
      amount: secondSuggestion,
      allowExceedingSuggestion: true,
    });
    expect(override.data).toMatchObject({
      amount: secondSuggestion,
      contributionKind: 'ADDITIONAL',
      state: 'PLANNED',
    });
  });

  it('blocks deleting paused recurrence targets without movements until the recurrence is ended', async () => {
    const account = await newAccount('Paused plan source');
    const investment = (
      await createInvestment({
        name: 'Paused plan target',
        type: 'RESERVE',
        targetAmount: null,
      })
    ).data;
    const recurrence = (
      await createRecurrence({
        type: 'INVESTMENT_CONTRIBUTION',
        description: 'Future paused plan',
        amount: '70.00',
        frequency: 'MONTHLY',
        startDate: today().add(2, 'year').format(DATE_ONLY_FORMAT),
        accountUuid: account.uuid,
        investmentUuid: investment.uuid,
      })
    ).data;
    await updateRecurrenceState({ uuid: recurrence.uuid, state: 'PAUSED' });
    expect(
      (await fetchRecurrenceOccurrences(recurrence.uuid)).data,
    ).toHaveLength(0);
    await expectStatus(deleteAccount(account.uuid), 409);
    await expectStatus(deleteInvestment(investment.uuid), 409);
    await endRecurrence({ uuid: recurrence.uuid, payload: {} });
    expect((await deleteInvestment(investment.uuid)).data).toBeNull();
    expect((await deleteAccount(account.uuid)).data).toBeNull();
  });

  it('keeps canceled contribution history and ended recurrence state after investment reactivation', async () => {
    const account = await newAccount('Archived plan source');
    const investment = (
      await createInvestment({
        name: 'Archived plan target',
        type: 'RESERVE',
        targetAmount: null,
      })
    ).data;
    const recurrence = (
      await createRecurrence({
        type: 'INVESTMENT_CONTRIBUTION',
        description: 'Archived contribution plan',
        amount: '70.00',
        frequency: 'MONTHLY',
        startDate: todayDateOnly(),
        accountUuid: account.uuid,
        investmentUuid: investment.uuid,
      })
    ).data;
    const before = (
      await fetchRecurrenceOccurrences(recurrence.uuid, { limit: 50 })
    ).data;
    await updateInvestmentStatus({
      uuid: investment.uuid,
      status: 'INACTIVE',
      pendingOperations: 'CANCEL',
    });
    await updateInvestmentStatus({ uuid: investment.uuid, status: 'ACTIVE' });
    const after = (
      await fetchRecurrenceOccurrences(recurrence.uuid, { limit: 50 })
    ).data;
    expect(after.map(({ uuid }) => uuid)).toEqual(
      before.map(({ uuid }) => uuid),
    );
    expect(after.every(({ state }) => state === 'CANCELED')).toBe(true);
    expect(
      (await fetchRecurrences({ description: 'Archived contribution plan' }))
        .data[0],
    ).toMatchObject({ uuid: recurrence.uuid, state: 'ENDED' });
  });

  it('generates every financial report of the caller and reads its errors from the blob body', async () => {
    const options = {
      orientation: 'PORTRAIT',
      timeZone: 'America/Sao_Paulo',
    } as const;
    const period = { from: '2040-03-01', to: '2040-03-31' };
    const expenseCategory = (
      await fetchTransactionCategories({ kind: 'EXPENSE', limit: 1 })
    ).data[0];
    const account = await newAccount('Contract report checking', '2040-01-01');
    const card = await createCreditCard({
      name: 'Contract report card',
      creditLimit: '1000.00',
      closingDay: 5,
      dueDay: 12,
      isDefault: false,
    });

    await createTransaction({
      type: 'EXPENSE',
      description: 'Contract report groceries',
      amount: '12.34',
      date: '2040-03-10',
      state: 'PLANNED',
      accountUuid: account.uuid,
      categoryUuid: expenseCategory.uuid,
    });
    await createCreditCardPurchase({
      cardUuid: card.data.uuid,
      categoryUuid: expenseCategory.uuid,
      description: 'Contract report purchase',
      amount: '30.00',
      purchaseDate: '2040-03-10',
      installmentCount: 1,
    });
    await createRecurrence({
      type: 'EXPENSE',
      description: 'Contract report subscription',
      amount: '10.00',
      frequency: 'MONTHLY',
      startDate: '2040-03-15',
      accountUuid: account.uuid,
      categoryUuid: expenseCategory.uuid,
    });
    await createInvestment({
      name: 'Contract report goal',
      type: 'GOAL',
      targetAmount: '100.00',
    });

    const reports = [
      fetchTransactionsReport({
        ...options,
        ...period,
        type: 'EXPENSE',
        state: 'PLANNED',
        accountUuid: account.uuid,
        categoryUuid: expenseCategory.uuid,
      }),
      fetchCreditCardPurchasesReport({
        ...options,
        ...period,
        cardUuid: card.data.uuid,
        categoryUuid: expenseCategory.uuid,
      }),
      fetchRecurrencesReport({ ...options, type: 'EXPENSE', state: 'ACTIVE' }),
      fetchAccountsReport({ ...options, includeInactive: true }),
      fetchCreditCardsReport({ ...options, includeInactive: false }),
      fetchInvestmentsReport({
        ...options,
        orientation: 'LANDSCAPE',
        type: 'GOAL',
        includeInactive: false,
      }),
    ];

    for (const pdf of await Promise.all(reports)) {
      expect(pdf.type).toBe('application/pdf');
      expect(await pdf.slice(0, 5).text()).toBe('%PDF-');
    }

    await expect(
      fetchTransactionsReport({
        ...options,
        from: '1990-01-01',
        to: '1990-01-31',
      }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        getHttpStatus(error) === 422 &&
        getApiErrorMessage(error) === 'No records match the selected filters',
    );

    await login(backend.admin);
    await expectStatus(
      fetchAccountsReport({ ...options, includeInactive: true }),
      422,
    );
  });

  it('simulates the coming months without registering the items', async () => {
    const card = await createCreditCard({
      name: 'Contract simulation card',
      creditLimit: '5000.00',
      closingDay: 5,
      dueDay: 12,
      isDefault: false,
    });
    const countRecords = async () =>
      Promise.all([
        fetchCreditCardPurchases({ cardUuid: card.data.uuid }),
        fetchRecurrences({ state: 'ACTIVE' }),
      ]).then((lists) => lists.map(({ meta }) => meta.total));
    const recordsBefore = await countRecords();

    const { months, remainingInstallments } = await simulateMonths([
      {
        type: 'CARD_PURCHASE',
        description: 'Contract laptop',
        amount: '2400.00',
        startDate: todayDateOnly(),
        creditCardUuid: card.data.uuid,
        installmentCount: 24,
      },
      {
        type: 'INVESTMENT',
        description: 'Contract reserve',
        amount: '50.00',
        startDate: todayDateOnly(),
        frequency: 'MONTHLY',
      },
    ]);

    expect(months).toHaveLength(13);
    expect(months[2].entries).toContainEqual(
      expect.objectContaining({
        description: 'Contract laptop',
        amount: '100.00',
      }),
    );
    expect(remainingInstallments).toHaveLength(1);
    expect(await countRecords()).toEqual(recordsBefore);
    await expectStatus(
      simulateMonths([
        {
          type: 'EXPENSE',
          description: 'Contract past expense',
          amount: '10.00',
          startDate: '2020-01-01',
        },
      ]),
      422,
    );
  });
});
