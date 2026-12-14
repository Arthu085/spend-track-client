import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import dayjs from 'dayjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes, creditCardInvoicesPath } from '@/core/router/app-routes';
import { dateInputFormat } from '@/shared/date/date-only';
import { formatMonthLabel } from '@/shared/date/month-ref';
import { formatMoney } from '@/shared/money/money';
import {
  buildCreditCard,
  buildCreditCardInvoice,
  buildCreditCardInvoiceDetail,
} from '@/test/credit-card-fixture';
import { financialAbilitiesWithout } from '@/test/financial-abilities';
import { findDialog } from '@/test/find-dialog';
import {
  columnHeader,
  expectHeaderSortCycle,
  expectSortableHeaders,
} from '@/test/list-sorting';
import { requestBody } from '@/test/http-stub';
import {
  envelope,
  findRow,
  listPage,
  nubank,
  renderWithRoutes,
  save,
  type StubRoutes,
} from './credit-card-test-support';

const visa = buildCreditCard({ creditBalance: '25.00' });
const invoice = buildCreditCardInvoice({
  status: 'CLOSED',
  statusLabel: 'Fechada',
});
const invoiceDetail = buildCreditCardInvoiceDetail({
  status: 'CLOSED',
  statusLabel: 'Fechada',
  paid: '100.00',
  outstanding: '200.00',
  payments: [
    {
      uuid: 'c3d4e5f6-cccc-4c3e-9f1a-1a2b3c4d5e6f',
      invoice: {
        uuid: invoice.uuid,
        referenceMonth: invoice.referenceMonth,
        closingDate: invoice.closingDate,
        dueDate: invoice.dueDate,
      },
      account: { uuid: nubank.uuid, name: nubank.name, status: 'ACTIVE' },
      amount: '100.00',
      paidOn: '2026-11-06',
      source: 'ACCOUNT',
      sourceLabel: 'Conta',
      canceledAt: null,
      createdAt: '2026-11-06T12:00:00.000Z',
    },
  ],
});

const money = (amount: string) => formatMoney(amount, i18n.language);
const november = () =>
  formatMonthLabel({ year: 2026, month: 11 }, i18n.language);

describe('CreditCardsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-08T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists active cards with their billing cycle, limits, and credit', async () => {
    const { sent } = renderWithRoutes(AppRoutes.CREDIT_CARDS, {
      'GET /credit-cards': listPage([visa]),
    });

    const row = await findRow(visa.uuid);
    expect(within(row).getByText('Visa')).toBeInTheDocument();
    expect(
      within(row).getByText(i18n.t('creditCards.default')),
    ).toBeInTheDocument();
    expect(
      within(row).getByText(
        i18n.t('creditCards.billingDays', { closingDay: 5, dueDay: 12 }),
      ),
    ).toBeInTheDocument();
    expect(within(row).getByText(money('4700.00'))).toBeInTheDocument();
    expect(within(row).getByText(money('25.00'))).toBeInTheDocument();
    expect(sent('GET /credit-cards')[0].params).toEqual({
      page: 1,
      limit: 20,
      status: 'ACTIVE',
    });
  });

  it('sorts cards on the server while keeping the other parameters', async () => {
    const { router, sent } = renderWithRoutes(
      `${AppRoutes.CREDIT_CARDS}?page=2&status=INACTIVE&extra=keep`,
      { 'GET /credit-cards': listPage([visa]) },
    );
    await findRow(visa.uuid);

    await expectHeaderSortCycle(
      columnHeader(i18n.t('creditCards.fields.creditLimit')),
      () => sent('GET /credit-cards').at(-1)?.params,
      'creditLimit',
    );
    expect(router.state.location.search).toBe('?status=INACTIVE&extra=keep');
    expectSortableHeaders([
      i18n.t('creditCards.fields.name'),
      i18n.t('creditCards.fields.status'),
    ]);
  });

  describe('archiving', () => {
    const pendingPath = `GET /credit-cards/${visa.uuid}/pending-operations`;
    const statusPath = `PUT /credit-cards/${visa.uuid}/status`;
    const archived = envelope(
      { ...visa, status: 'INACTIVE', statusLabel: 'Inativo' },
      'Cartão atualizado',
    );

    const toggle = async () => {
      fireEvent.click(
        within(await findRow(visa.uuid)).getByRole('switch', {
          name: i18n.t('creditCards.actions.toggleStatus', { name: 'Visa' }),
        }),
      );
    };

    const findArchiveDialog = () =>
      findDialog(i18n.t('creditCards.archive.description'));

    const renderCards = (routes: StubRoutes) =>
      renderWithRoutes(AppRoutes.CREDIT_CARDS, {
        'GET /credit-cards': listPage([visa]),
        ...routes,
      });

    it('archives directly when nothing is planned', async () => {
      const { sent } = renderCards({
        [pendingPath]: envelope({ count: 0, total: '0.00' }),
        [statusPath]: archived,
      });

      await toggle();

      await waitFor(() => {
        expect(sent(statusPath)).toHaveLength(1);
      });
      expect(requestBody(sent(statusPath)[0])).toEqual({ status: 'INACTIVE' });
      expect(
        screen.queryByText(i18n.t('creditCards.archive.description')),
      ).not.toBeInTheDocument();
    });

    it.each([
      ['KEEP', 'pendingOperations.keep'],
      ['CANCEL', 'pendingOperations.cancel'],
    ] as const)(
      'shows the count and total of planned charges and sends %s',
      async (decision, label) => {
        const { sent } = renderCards({
          [pendingPath]: envelope({ count: 2, total: '111.80' }),
          [statusPath]: archived,
        });

        await toggle();

        const dialog = await findArchiveDialog();
        expect(
          within(dialog).getByText(
            i18n.t('pendingOperations.summary', {
              count: 2,
              total: money('111.80'),
            }),
          ),
        ).toBeInTheDocument();
        expect(sent(statusPath)).toHaveLength(0);

        fireEvent.click(
          within(dialog).getByRole('button', { name: i18n.t(label) }),
        );

        await waitFor(() => {
          expect(sent(statusPath)).toHaveLength(1);
        });
        expect(requestBody(sent(statusPath)[0])).toEqual({
          status: 'INACTIVE',
          pendingOperations: decision,
        });
        expect(
          await screen.findByText('Cartão atualizado'),
        ).toBeInTheDocument();
      },
    );

    it('changes nothing when the dialog is closed', async () => {
      const { sent } = renderCards({
        [pendingPath]: envelope({ count: 1, total: '55.90' }),
      });

      await toggle();

      fireEvent.click(
        within(await findArchiveDialog()).getByText(i18n.t('common.close')),
      );

      expect(sent(statusPath)).toHaveLength(0);
      expect(
        within(await findRow(visa.uuid)).getByRole('switch'),
      ).toBeChecked();
    });

    it('shows the API error and keeps the card when the check fails', async () => {
      const { sent } = renderCards({
        [pendingPath]: {
          status: 404,
          data: { message: 'Cartão não encontrado' },
        },
      });

      await toggle();

      expect(
        await screen.findByText('Cartão não encontrado'),
      ).toBeInTheDocument();
      expect(sent(statusPath)).toHaveLength(0);
    });

    it('shows the API error when archiving is refused after the decision', async () => {
      renderCards({
        [pendingPath]: envelope({ count: 1, total: '55.90' }),
        [statusPath]: {
          status: 409,
          data: { message: 'Conflito ao arquivar' },
        },
      });

      await toggle();

      fireEvent.click(
        within(await findArchiveDialog()).getByRole('button', {
          name: i18n.t('pendingOperations.keep'),
        }),
      );

      expect(
        await screen.findByText('Conflito ao arquivar'),
      ).toBeInTheDocument();
    });

    it('reactivates without asking about planned charges', async () => {
      const inactive = buildCreditCard({
        status: 'INACTIVE',
        statusLabel: 'Inativo',
      });
      const { sent } = renderCards({
        'GET /credit-cards': listPage([inactive]),
        [statusPath]: envelope(visa, 'Cartão atualizado'),
      });

      await toggle();

      await waitFor(() => {
        expect(sent(statusPath)).toHaveLength(1);
      });
      expect(requestBody(sent(statusPath)[0])).toEqual({ status: 'ACTIVE' });
      expect(sent(pendingPath)).toHaveLength(0);
    });
  });

  it('creates a card with its billing days', async () => {
    const { sent } = renderWithRoutes(AppRoutes.CREDIT_CARDS, {
      'GET /credit-cards': listPage([visa]),
      'POST /credit-cards': envelope(visa, 'Cartão criado'),
    });

    await findRow(visa.uuid);
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(i18n.t('creditCards.create.title')),
      }),
    );
    const dialog = await findDialog(i18n.t('creditCards.hints.billingDays'));
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.name')),
      { target: { value: 'Master' } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.creditLimit')),
      { target: { value: '1500' } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.closingDay')),
      { target: { value: '28' } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.dueDay')),
      { target: { value: '5' } },
    );
    save(dialog);

    expect(await screen.findByText('Cartão criado')).toBeInTheDocument();
    expect(requestBody(sent('POST /credit-cards')[0])).toEqual({
      name: 'Master',
      creditLimit: expect.stringMatching(/^1500(\.00?)?$/) as unknown,
      closingDay: 28,
      dueDay: 5,
      isDefault: false,
    });
  });

  it('opens the invoices of a card and shows one with its charges and payments', async () => {
    const { router } = renderWithRoutes(AppRoutes.CREDIT_CARDS, {
      'GET /credit-cards': listPage([visa]),
      [`GET /credit-cards/${visa.uuid}/invoices`]: listPage([invoice]),
      [`GET /credit-card-invoices/${invoice.uuid}`]: envelope(invoiceDetail),
    });

    const row = await findRow(visa.uuid);
    fireEvent.click(
      within(row).getByRole('link', {
        name: i18n.t('creditCards.actions.invoices', { name: 'Visa' }),
      }),
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        creditCardInvoicesPath(visa.uuid),
      );
    });
    expect(
      await screen.findByRole('heading', {
        name: i18n.t('creditCards.invoices.titleOf', { name: 'Visa' }),
      }),
    ).toBeInTheDocument();
    const invoiceRow = await findRow(invoice.uuid);
    expect(within(invoiceRow).getByText('Fechada')).toBeInTheDocument();

    fireEvent.click(
      within(invoiceRow).getByRole('button', {
        name: i18n.t('creditCards.actions.viewInvoice', { month: november() }),
      }),
    );

    const dialog = await findDialog(i18n.t('creditCards.invoice.payments'));
    expect(within(dialog).getByText(/Tênis/)).toBeInTheDocument();
    expect(within(dialog).getByText(/\(1\/3\)/)).toBeInTheDocument();
    expect(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.outstanding')),
    ).toHaveTextContent(money('200.00'));
  });

  it('paginates invoice entries and opens another invoice on its first page', async () => {
    const charges = (prefix: string) =>
      Array.from({ length: 12 }, (_, index) => ({
        ...invoiceDetail.chargeEntries[0],
        purchaseUuid: `9d805f46-9999-4c3e-9f1a-${String(index).padStart(12, '0')}`,
        description: `${prefix} ${index + 1}`,
        installmentNumber: 1,
        installmentCount: 1,
      }));
    const december = buildCreditCardInvoice({
      uuid: '8c7f4e35-dddd-4c3e-9f1a-1a2b3c4d5e6f',
      referenceMonth: '2026-12-01',
      closingDate: '2026-12-05',
      dueDate: '2026-12-12',
    });
    renderWithRoutes(creditCardInvoicesPath(visa.uuid), {
      [`GET /credit-cards/${visa.uuid}/invoices`]: listPage([
        december,
        invoice,
      ]),
      [`GET /credit-card-invoices/${invoice.uuid}`]: envelope({
        ...invoiceDetail,
        chargeEntries: charges('November'),
      }),
      [`GET /credit-card-invoices/${december.uuid}`]: envelope(
        buildCreditCardInvoiceDetail({
          ...december,
          chargeEntries: charges('December'),
        }),
      ),
    });
    const viewInvoice = async (uuid: string, month: number) => {
      fireEvent.click(
        within(await findRow(uuid)).getByRole('button', {
          name: i18n.t('creditCards.actions.viewInvoice', {
            month: formatMonthLabel({ year: 2026, month }, i18n.language),
          }),
        }),
      );
      return findDialog(i18n.t('creditCards.invoice.payments'));
    };

    const dialog = await viewInvoice(invoice.uuid, 11);

    expect(within(dialog).getByText('November 10')).toBeInTheDocument();
    expect(within(dialog).queryByText('November 11')).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(i18n.t('list.total', { count: 12 })),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText(i18n.t('list.total', { count: 1 })),
    ).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByTitle('2'));

    expect(await within(dialog).findByText('November 11')).toBeInTheDocument();
    expect(within(dialog).queryByText('November 1')).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByText(i18n.t('common.close')));

    const nextDialog = await viewInvoice(december.uuid, 12);

    expect(
      await within(nextDialog).findByText('December 1'),
    ).toBeInTheDocument();
    expect(
      within(nextDialog).queryByText('December 11'),
    ).not.toBeInTheDocument();
  });

  it('hides invoice payments without READ on accounts', async () => {
    const { sent } = renderWithRoutes(creditCardInvoicesPath(visa.uuid), {
      'GET /users/me/abilities': envelope(financialAbilitiesWithout('ACCOUNT')),
      [`GET /credit-cards/${visa.uuid}/invoices`]: listPage([invoice]),
      [`GET /credit-card-invoices/${invoice.uuid}`]: envelope(invoiceDetail),
    });

    fireEvent.click(
      within(await findRow(invoice.uuid)).getByRole('button', {
        name: i18n.t('creditCards.actions.viewInvoice', { month: november() }),
      }),
    );
    const dialog = await findDialog(i18n.t('creditCards.invoice.payments'));

    expect(
      within(dialog).queryByRole('button', {
        name: new RegExp(i18n.t('creditCards.pay.title')),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('button', {
        name: new RegExp(i18n.t('creditCards.historical.title')),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', {
        name: i18n.t('creditCards.actions.cancelPayment', {
          amount: invoiceDetail.payments[0].amount,
        }),
      }),
    ).toBeInTheDocument();
    expect(sent('GET /accounts')).toHaveLength(0);
  });

  it('pays part of an invoice from an account and cancels a payment', async () => {
    const { sent } = renderWithRoutes(creditCardInvoicesPath(visa.uuid), {
      [`GET /credit-cards/${visa.uuid}/invoices`]: listPage([invoice]),
      [`GET /credit-card-invoices/${invoice.uuid}`]: envelope(invoiceDetail),
      [`POST /credit-card-invoices/${invoice.uuid}/payments`]: envelope(
        invoiceDetail.payments[0],
        'Pagamento registrado',
      ),
      [`PUT /credit-card-invoices/${invoice.uuid}/payments/${invoiceDetail.payments[0].uuid}/cancellation`]:
        envelope(
          { ...invoiceDetail.payments[0], canceledAt: '2026-11-08T15:00:00Z' },
          'Pagamento cancelado',
        ),
    });

    fireEvent.click(
      within(await findRow(invoice.uuid)).getByRole('button', {
        name: i18n.t('creditCards.actions.viewInvoice', { month: november() }),
      }),
    );
    const dialog = await findDialog(i18n.t('creditCards.invoice.payments'));

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: new RegExp(i18n.t('creditCards.pay.title')),
      }),
    );
    const payDialog = await findDialog(i18n.t('creditCards.pay.hint'));
    expect(await within(payDialog).findByText(nubank.name)).toBeInTheDocument();
    fireEvent.change(
      within(payDialog).getByLabelText(i18n.t('creditCards.fields.amount')),
      { target: { value: '50' } },
    );
    save(payDialog);

    expect(await screen.findByText('Pagamento registrado')).toBeInTheDocument();
    expect(
      requestBody(
        sent(`POST /credit-card-invoices/${invoice.uuid}/payments`)[0],
      ),
    ).toEqual({
      accountUuid: nubank.uuid,
      amount: expect.stringMatching(/^50(\.00?)?$/) as unknown,
      paidOn: '2026-11-08',
    });

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: i18n.t('creditCards.actions.cancelPayment', { amount: '100.00' }),
      }),
    );
    const confirm = await findDialog(
      i18n.t('creditCards.cancelPayment.description'),
    );
    fireEvent.click(
      within(confirm).getByRole('button', {
        name: i18n.t('creditCards.cancelPayment.confirm'),
      }),
    );

    expect(await screen.findByText('Pagamento cancelado')).toBeInTheDocument();
  });

  describe('historical payments', () => {
    const settlementPath = `POST /credit-card-invoices/${invoice.uuid}/historical-settlements`;
    const settlement = {
      ...invoiceDetail.payments[0],
      uuid: 'd4e5f6a7-dddd-4c3e-9f1a-1a2b3c4d5e6f',
      amount: '200.00',
      paidOn: '2026-09-20',
      source: 'HISTORICAL_SETTLEMENT' as const,
      sourceLabel: 'Pagamento histórico',
    };
    const archived = {
      ...nubank,
      uuid: 'e5f6a7b8-eeee-4c3e-9f1a-1a2b3c4d5e6f',
      name: 'Banco antigo',
      isDefault: false,
      status: 'INACTIVE' as const,
      statusLabel: 'Inativo',
    };

    const openModal = async (routes: StubRoutes = {}) => {
      const rendered = renderWithRoutes(creditCardInvoicesPath(visa.uuid), {
        [`GET /credit-cards/${visa.uuid}/invoices`]: listPage([invoice]),
        [`GET /credit-card-invoices/${invoice.uuid}`]: envelope(invoiceDetail),
        'GET /accounts': ({ params }) =>
          listPage(
            (params as { status: string }).status === 'INACTIVE'
              ? [archived]
              : [nubank],
          ),
        [settlementPath]: envelope(
          settlement,
          'Pagamento histórico registrado',
        ),
        ...routes,
      });

      fireEvent.click(
        within(await findRow(invoice.uuid)).getByRole('button', {
          name: i18n.t('creditCards.actions.viewInvoice', {
            month: november(),
          }),
        }),
      );
      const invoiceDialog = await findDialog(
        i18n.t('creditCards.invoice.payments'),
      );

      fireEvent.click(
        within(invoiceDialog).getByRole('button', {
          name: new RegExp(i18n.t('creditCards.historical.title')),
        }),
      );
      const dialog = await findDialog(i18n.t('creditCards.historical.hint'));
      await within(dialog).findByText(nubank.name);

      return { ...rendered, dialog, invoiceDialog };
    };

    const setDate = (dialog: HTMLElement, value: string) => {
      const input = within(dialog).getByLabelText(
        i18n.t('creditCards.fields.paidOn'),
      );

      fireEvent.mouseDown(input);
      fireEvent.change(input, {
        target: { value: dayjs(value).format(dateInputFormat(i18n.language)) },
      });
      fireEvent.keyDown(input, { key: 'Enter' });
    };

    it('explains that no balance changes and prefills the outstanding amount', async () => {
      const { dialog } = await openModal();

      expect(
        within(dialog).getByLabelText(i18n.t('creditCards.fields.amount')),
      ).toHaveValue('200.00');
      expect(
        within(dialog).getByText(
          i18n.t('creditCards.historical.openingDate', {
            date: new Intl.DateTimeFormat(i18n.language, {
              timeZone: 'UTC',
            }).format(new Date('2026-10-01T00:00:00Z')),
          }),
        ),
      ).toBeInTheDocument();
    });

    it('records a payment dated before the opening date of the account', async () => {
      const { dialog, sent } = await openModal();

      setDate(dialog, '2026-09-20');
      save(dialog);

      expect(
        await screen.findByText('Pagamento histórico registrado'),
      ).toBeInTheDocument();
      expect(requestBody(sent(settlementPath)[0])).toEqual({
        accountUuid: nubank.uuid,
        amount: '200.00',
        paidOn: '2026-09-20',
      });
    });

    it('requires a date', async () => {
      const { dialog, sent } = await openModal();

      save(dialog);

      expect(
        await within(dialog).findByText(i18n.t('validation.required')),
      ).toBeInTheDocument();
      expect(sent(settlementPath)).toHaveLength(0);
    });

    it('rejects a date on or after the opening date without calling the API', async () => {
      const { dialog, sent } = await openModal();

      setDate(dialog, '2026-10-01');
      save(dialog);

      expect(
        await within(dialog).findByText(
          i18n.t('creditCards.historical.dateNotBeforeOpening', {
            date: new Intl.DateTimeFormat(i18n.language, {
              timeZone: 'UTC',
            }).format(new Date('2026-10-01T00:00:00Z')),
          }),
        ),
      ).toBeInTheDocument();
      expect(sent(settlementPath)).toHaveLength(0);
    });

    it('rejects a future date whatever the opening date of the account', async () => {
      const opensLater = { ...nubank, openingBalanceDate: '2027-01-01' };
      const { dialog, sent } = await openModal({
        'GET /accounts': ({ params }) =>
          listPage(
            (params as { status: string }).status === 'INACTIVE'
              ? []
              : [opensLater],
          ),
      });

      setDate(dialog, '2026-11-20');
      save(dialog);

      expect(
        await within(dialog).findByText(
          i18n.t('creditCards.historical.dateInFuture'),
        ),
      ).toBeInTheDocument();
      expect(sent(settlementPath)).toHaveLength(0);
    });

    it('offers archived accounts, identified as such', async () => {
      const { dialog } = await openModal();

      fireEvent.mouseDown(
        within(dialog).getByLabelText(i18n.t('creditCards.fields.account')),
      );

      expect(
        await screen.findByTitle(
          i18n.t('creditCards.historical.archivedAccount', {
            name: archived.name,
          }),
        ),
      ).toBeInTheDocument();
    });

    it('shows an API refusal and keeps the modal open', async () => {
      const { dialog } = await openModal({
        [settlementPath]: {
          status: 409,
          data: {
            statusCode: 409,
            message: 'Pagamento histórico já registrado',
          },
        },
      });

      setDate(dialog, '2026-09-20');
      save(dialog);

      expect(
        await screen.findByText('Pagamento histórico já registrado'),
      ).toBeInTheDocument();
      expect(dialog).toBeInTheDocument();
    });

    it('marks settlements in the list and warns that canceling moves no balance', async () => {
      const cancelPath = `PUT /credit-card-invoices/${invoice.uuid}/payments/${settlement.uuid}/cancellation`;
      const { sent } = renderWithRoutes(creditCardInvoicesPath(visa.uuid), {
        [`GET /credit-cards/${visa.uuid}/invoices`]: listPage([invoice]),
        [`GET /credit-card-invoices/${invoice.uuid}`]: envelope({
          ...invoiceDetail,
          payments: [settlement],
          historicalPaid: '200.00',
        }),
        [cancelPath]: envelope(
          { ...settlement, canceledAt: '2026-11-08T15:00:00Z' },
          'Pagamento histórico cancelado',
        ),
      });

      fireEvent.click(
        within(await findRow(invoice.uuid)).getByRole('button', {
          name: i18n.t('creditCards.actions.viewInvoice', {
            month: november(),
          }),
        }),
      );
      const dialog = await findDialog(i18n.t('creditCards.invoice.payments'));

      expect(
        within(dialog).getByText(settlement.sourceLabel),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByLabelText(
          i18n.t('creditCards.fields.historicalPaid'),
        ),
      ).toHaveTextContent(money('200.00'));

      fireEvent.click(
        within(dialog).getByRole('button', {
          name: i18n.t('creditCards.actions.cancelSettlement', {
            amount: settlement.amount,
          }),
        }),
      );
      const confirm = await findDialog(
        i18n.t('creditCards.cancelSettlement.description'),
      );

      expect(sent(cancelPath)).toHaveLength(0);

      fireEvent.click(
        within(confirm).getByRole('button', {
          name: i18n.t('creditCards.cancelSettlement.confirm'),
        }),
      );

      expect(
        await screen.findByText('Pagamento histórico cancelado'),
      ).toBeInTheDocument();
      expect(sent(cancelPath)).toHaveLength(1);
    });
  });
});
