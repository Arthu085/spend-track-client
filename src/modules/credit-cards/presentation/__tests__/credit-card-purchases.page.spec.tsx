import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes } from '@/core/router/app-routes';
import { formatMoney } from '@/shared/money/money';
import {
  buildCreditCard,
  buildCreditCardPurchase,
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
  chooseOption,
  envelope,
  findRow,
  groceries,
  listPage,
  renderWithRoutes,
  save,
} from './credit-card-test-support';

const visa = buildCreditCard();
const shoes = buildCreditCardPurchase();
const OCTOBER_2026 = `${AppRoutes.CREDIT_CARD_PURCHASES}?year=2026&month=10`;

const money = (amount: string) => formatMoney(amount, i18n.language);

const renderPurchases = (routes = {}) =>
  renderWithRoutes(OCTOBER_2026, {
    'GET /credit-cards': listPage([visa]),
    'GET /credit-card-purchases': listPage([shoes]),
    ...routes,
  });

describe('CreditCardPurchasesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-29T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('hides the purchase form and the category filter without READ on categories', async () => {
    const { sent } = renderPurchases({
      'GET /users/me/abilities': envelope(
        financialAbilitiesWithout('TRANSACTION_CATEGORY'),
      ),
    });

    const row = await findRow(shoes.uuid);
    expect(
      screen.queryByRole('button', {
        name: new RegExp(i18n.t('creditCards.purchases.create.title')),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole('button', {
        name: i18n.t('creditCards.actions.editPurchase', {
          description: shoes.description,
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).getByRole('button', {
        name: i18n.t('creditCards.actions.refund', {
          description: shoes.description,
        }),
      }),
    ).toBeInTheDocument();
    const filters = screen.getByRole('search');
    expect(
      within(filters).getByLabelText(i18n.t('creditCards.fields.card')),
    ).toBeInTheDocument();
    expect(
      within(filters).queryByLabelText(i18n.t('creditCards.fields.category')),
    ).not.toBeInTheDocument();
    expect(sent('GET /transaction-categories')).toHaveLength(0);
  });

  it("lists the month's purchases with their installments", async () => {
    const { sent } = renderPurchases();

    const row = await findRow(shoes.uuid);
    expect(within(row).getByText('Tênis')).toBeInTheDocument();
    expect(within(row).getByText(money('300.00'))).toBeInTheDocument();
    expect(
      within(row).getByText(
        new RegExp(i18n.t('creditCards.installmentsSummary', { count: 3 })),
      ),
    ).toBeInTheDocument();
    expect(sent('GET /credit-card-purchases')[0].params).toEqual({
      page: 1,
      limit: 20,
      from: '2026-10-01',
      to: '2026-10-31',
    });
  });

  it('sorts purchases on the server within the selected month', async () => {
    const { router, sent } = renderWithRoutes(`${OCTOBER_2026}&page=2`, {
      'GET /credit-cards': listPage([visa]),
      'GET /credit-card-purchases': listPage([shoes]),
    });
    await findRow(shoes.uuid);

    await expectHeaderSortCycle(
      columnHeader(i18n.t('creditCards.fields.category')),
      () => sent('GET /credit-card-purchases').at(-1)?.params,
      'category',
    );
    expect(sent('GET /credit-card-purchases').at(-1)?.params).toEqual({
      page: 1,
      limit: 20,
      from: '2026-10-01',
      to: '2026-10-31',
    });
    expect(router.state.location.search).toBe('?year=2026&month=10');
    expectSortableHeaders([
      i18n.t('creditCards.fields.purchaseDate'),
      i18n.t('creditCards.fields.description'),
      i18n.t('creditCards.fields.card'),
      i18n.t('creditCards.fields.amount'),
    ]);
  });

  const openCreateDialog = async () => {
    await findRow(shoes.uuid);
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(i18n.t('creditCards.purchases.create.title')),
      }),
    );
    const dialog = await findDialog(i18n.t('creditCards.hints.installments'));
    await waitFor(() => {
      expect(within(dialog).getByTitle(visa.name)).toBeInTheDocument();
    });

    return dialog;
  };

  const fillRow = (
    dialog: HTMLElement,
    index: number,
    values: { description: string; amount: string },
  ) => {
    fireEvent.change(
      within(dialog).getAllByLabelText(
        i18n.t('creditCards.fields.description'),
      )[index],
      { target: { value: values.description } },
    );
    fireEvent.change(
      within(dialog).getAllByLabelText(i18n.t('creditCards.fields.amount'))[
        index
      ],
      { target: { value: values.amount } },
    );
  };

  it('records a purchase in installments on the default card', async () => {
    const { sent } = renderPurchases({
      'POST /credit-card-purchases/batch': envelope(
        [shoes],
        'Compra registrada',
      ),
    });

    const dialog = await openCreateDialog();
    fillRow(dialog, 0, { description: 'Tênis', amount: '300' });
    fireEvent.change(
      within(dialog).getByLabelText(
        i18n.t('creditCards.fields.installmentCount'),
      ),
      { target: { value: '3' } },
    );
    await chooseOption(
      dialog,
      i18n.t('creditCards.fields.category'),
      groceries.name,
    );
    save(dialog);

    expect(await screen.findByText('Compra registrada')).toBeInTheDocument();
    expect(requestBody(sent('POST /credit-card-purchases/batch')[0])).toEqual({
      purchases: [
        {
          cardUuid: visa.uuid,
          categoryUuid: groceries.uuid,
          description: 'Tênis',
          amount: expect.stringMatching(/^300(\.00?)?$/) as unknown,
          purchaseDate: '2026-10-29',
          installmentCount: 3,
        },
      ],
    });
  });

  it('records several purchases at once, each new row starting from the previous card and category', async () => {
    const { sent } = renderPurchases({
      'POST /credit-card-purchases/batch': envelope(
        [shoes, shoes],
        'Compras registradas',
      ),
    });

    const dialog = await openCreateDialog();
    const removeRow = (number: number) =>
      within(dialog).getByRole('button', {
        name: i18n.t('creditCards.actions.removePurchaseRow', { number }),
      });
    expect(removeRow(1)).toBeDisabled();
    await chooseOption(
      dialog,
      i18n.t('creditCards.fields.category'),
      groceries.name,
    );
    fillRow(dialog, 0, { description: 'Tênis', amount: '300' });

    const addRow = within(dialog).getByRole('button', {
      name: new RegExp(i18n.t('creditCards.actions.addPurchaseRow')),
    });
    fireEvent.click(addRow);
    fireEvent.click(addRow);
    await waitFor(() => {
      expect(within(dialog).getAllByTitle(groceries.name)).toHaveLength(3);
    });
    expect(within(dialog).getAllByTitle(visa.name)).toHaveLength(3);
    fireEvent.click(removeRow(3));
    await waitFor(() => {
      expect(within(dialog).getAllByTitle(visa.name)).toHaveLength(2);
    });
    fillRow(dialog, 1, { description: 'Mochila', amount: '120' });
    save(dialog);

    expect(await screen.findByText('Compras registradas')).toBeInTheDocument();
    expect(
      requestBody(sent('POST /credit-card-purchases/batch')[0]),
    ).toMatchObject({
      purchases: [
        {
          cardUuid: visa.uuid,
          categoryUuid: groceries.uuid,
          description: 'Tênis',
          installmentCount: 1,
        },
        {
          cardUuid: visa.uuid,
          categoryUuid: groceries.uuid,
          description: 'Mochila',
          purchaseDate: '2026-10-29',
          installmentCount: 1,
        },
      ],
    });
  });

  it('keeps every row in the form when one of them is invalid', async () => {
    const { sent } = renderPurchases();

    const dialog = await openCreateDialog();
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: new RegExp(i18n.t('creditCards.actions.addPurchaseRow')),
      }),
    );
    save(dialog);

    expect(
      await within(dialog).findAllByText(i18n.t('validation.required')),
    ).not.toHaveLength(0);
    expect(sent('POST /credit-card-purchases/batch')).toHaveLength(0);
  });

  const uploadStatement = (dialog: HTMLElement, content: string) => {
    const input = dialog.querySelector<HTMLInputElement>('input[type="file"]');

    if (!input) {
      throw new Error('File input not found');
    }

    fireEvent.change(input, {
      target: {
        files: [
          new File([content], 'Nubank_2027-01-10.csv', { type: 'text/csv' }),
        ],
      },
    });
  };

  it('imports the installment purchases of a Nubank statement into the rows', async () => {
    const { sent } = renderPurchases({
      'POST /credit-card-purchases/batch': envelope(
        [shoes, shoes],
        'Compras registradas',
      ),
    });

    const dialog = await openCreateDialog();
    expect(
      within(dialog)
        .getByRole('combobox', {
          name: i18n.t('creditCards.statementImport.bank'),
        })
        .closest('.ant-select'),
    ).toHaveTextContent('Nubank');
    await chooseOption(
      dialog,
      i18n.t('creditCards.fields.category'),
      groceries.name,
    );
    uploadStatement(
      dialog,
      [
        'date,title,amount',
        '2026-12-10,Sesi Farmacia Fm,"18,99"',
        '2026-12-10,Ebn*Tiktok Sh - Parcela 1/2,"71,27"',
        '2026-12-03,Pagamento recebido,"- 1.327,69"',
        '2026-12-03,Leonardotorquato - Parcela 3/10,"168,00"',
      ].join('\n'),
    );

    expect(
      await within(dialog).findByText(
        i18n.t('creditCards.statementImport.imported', {
          count: 2,
          skipped: 2,
        }),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByLabelText(i18n.t('creditCards.fields.description'))
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(['Ebn*Tiktok Sh', 'Leonardotorquato']);
    save(dialog);

    expect(await screen.findByText('Compras registradas')).toBeInTheDocument();
    expect(requestBody(sent('POST /credit-card-purchases/batch')[0])).toEqual({
      purchases: [
        {
          cardUuid: visa.uuid,
          categoryUuid: groceries.uuid,
          description: 'Ebn*Tiktok Sh',
          amount: '142.54',
          purchaseDate: '2026-12-10',
          installmentCount: 2,
        },
        {
          cardUuid: visa.uuid,
          categoryUuid: groceries.uuid,
          description: 'Leonardotorquato',
          amount: '1680.00',
          purchaseDate: '2026-10-03',
          installmentCount: 10,
        },
      ],
    });
  });

  it('keeps the rows and explains when a file has nothing to import', async () => {
    renderPurchases();

    const dialog = await openCreateDialog();
    fillRow(dialog, 0, { description: 'Tênis', amount: '300' });
    uploadStatement(dialog, 'date,title,amount\n2026-12-10,Farmacia,"18,99"');

    expect(
      await within(dialog).findByText(
        i18n.t('creditCards.statementImport.nothingToImport'),
      ),
    ).toBeInTheDocument();

    uploadStatement(dialog, 'Data;Valor\n10/12/2026;18,99');

    expect(
      await within(dialog).findByText(
        i18n.t('creditCards.statementImport.invalidFile', { bank: 'Nubank' }),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getAllByLabelText(
        i18n.t('creditCards.fields.description'),
      ),
    ).toHaveLength(1);
  });

  it('edits only the description, category, and notes', async () => {
    const { sent } = renderPurchases({
      [`PATCH /credit-card-purchases/${shoes.uuid}`]: envelope(
        shoes,
        'Compra atualizada',
      ),
    });

    fireEvent.click(
      within(await findRow(shoes.uuid)).getByRole('button', {
        name: i18n.t('creditCards.actions.editPurchase', {
          description: 'Tênis',
        }),
      }),
    );
    const dialog = await findDialog(i18n.t('creditCards.hints.purchaseLocked'));
    expect(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.amount')),
    ).toBeDisabled();
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.description')),
      { target: { value: 'Tênis de corrida' } },
    );
    save(dialog);

    expect(await screen.findByText('Compra atualizada')).toBeInTheDocument();
    expect(
      requestBody(sent(`PATCH /credit-card-purchases/${shoes.uuid}`)[0]),
    ).toEqual({ description: 'Tênis de corrida', notes: null });
  });

  it('refunds part of a purchase', async () => {
    const { sent } = renderPurchases({
      [`POST /credit-card-purchases/${shoes.uuid}/refunds`]: envelope(
        {
          uuid: 'd4e5f6a7-dddd-4c3e-9f1a-1a2b3c4d5e6f',
          purchase: { uuid: shoes.uuid, description: 'Tênis' },
          invoice: shoes.installments[0].invoice,
          amount: '50.00',
          date: '2026-10-29',
          notes: null,
          createdAt: '2026-10-29T15:00:00.000Z',
        },
        'Estorno registrado',
      ),
    });

    fireEvent.click(
      within(await findRow(shoes.uuid)).getByRole('button', {
        name: i18n.t('creditCards.actions.refund', { description: 'Tênis' }),
      }),
    );
    const dialog = await findDialog(i18n.t('creditCards.refund.hint'));
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.amount')),
      { target: { value: '50' } },
    );
    save(dialog);

    expect(await screen.findByText('Estorno registrado')).toBeInTheDocument();
    expect(
      requestBody(sent(`POST /credit-card-purchases/${shoes.uuid}/refunds`)[0]),
    ).toEqual({
      amount: expect.stringMatching(/^50(\.00?)?$/) as unknown,
      date: '2026-10-29',
    });
  });

  it('offers delete only for deletable purchases', async () => {
    renderPurchases({
      'GET /credit-card-purchases': listPage([
        { ...shoes, deletable: false, refundableAmount: '0.00' },
      ]),
    });

    const row = await findRow(shoes.uuid);
    expect(
      within(row).queryByRole('button', {
        name: i18n.t('creditCards.actions.deletePurchase', {
          description: 'Tênis',
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole('button', {
        name: i18n.t('creditCards.actions.refund', { description: 'Tênis' }),
      }),
    ).not.toBeInTheDocument();
  });
});
