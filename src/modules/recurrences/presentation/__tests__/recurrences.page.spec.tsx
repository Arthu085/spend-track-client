import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes } from '@/core/router/app-routes';
import {
  chooseOption,
  envelope,
  findRow,
  groceries,
  listPage,
  nubank,
  renderWithRoutes,
  save,
} from '@/modules/credit-cards/presentation/__tests__/credit-card-test-support';
import { buildInvestment } from '@/modules/investments/presentation/__tests__/investment-fixture';
import { formatDateOnly } from '@/shared/date/date-only';
import { formatMonthLabel } from '@/shared/date/month-ref';
import { formatMoney } from '@/shared/money/money';
import { buildCreditCard } from '@/test/credit-card-fixture';
import { financialAbilitiesWithout } from '@/test/financial-abilities';
import { findDialog } from '@/test/find-dialog';
import { requestBody } from '@/test/http-stub';
import {
  columnHeader,
  expectHeaderSortCycle,
  expectSortableHeaders,
} from '@/test/list-sorting';
import {
  buildRecurrence,
  buildRecurrenceOccurrence,
} from '@/test/recurrence-fixture';

const visa = buildCreditCard();
const netflix = buildRecurrence();
const rent = buildRecurrence({
  uuid: 'd4e5f6a7-dddd-4c3e-9f1a-1a2b3c4d5e6f',
  description: 'Aluguel',
  amount: '1500.00',
  startDate: '2026-01-05',
  endDate: '2026-12-05',
  nextOccurrenceDate: '2026-11-05',
  creditCard: null,
  account: { uuid: nubank.uuid, name: nubank.name, status: 'ACTIVE' },
});
const plannedCharge = buildRecurrenceOccurrence();
const confirmedCharge = buildRecurrenceOccurrence({
  uuid: 'f6a7b8c9-ffff-4c3e-9f1a-1a2b3c4d5e6f',
  occurrenceDate: '2026-10-15',
  date: '2026-10-15',
  state: 'COMPLETED',
  stateLabel: 'Realizada',
  completedOn: '2026-10-15',
  purchaseUuid: '9d805f46-9999-4c3e-9f1a-1a2b3c4d5e6f',
  invoiceMonth: '2026-11-01',
});
const occurrencesPath = `/recurrences/${netflix.uuid}/occurrences`;

const money = (amount: string) => formatMoney(amount, i18n.language);
const date = (value: string) => formatDateOnly(value, i18n.language);

const renderRecurrences = (routes = {}) =>
  renderWithRoutes(AppRoutes.RECURRENCES, {
    'GET /credit-cards': listPage([visa]),
    'GET /recurrences': listPage([netflix, rent]),
    [`GET ${occurrencesPath}`]: listPage([confirmedCharge, plannedCharge]),
    ...routes,
  });

const clickRowAction = async (uuid: string, name: string) => {
  fireEvent.click(within(await findRow(uuid)).getByRole('button', { name }));
};

const openOccurrences = async () => {
  await clickRowAction(
    netflix.uuid,
    i18n.t('recurrences.actions.occurrences', { description: 'Netflix' }),
  );

  return findDialog(i18n.t('recurrences.occurrences.cardHint'));
};

describe('RecurrencesPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-29T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists recurrences with their schedule, target, and next occurrence', async () => {
    const { sent } = renderRecurrences();

    const netflixRow = await findRow(netflix.uuid);
    expect(within(netflixRow).getByText('Visa')).toBeInTheDocument();
    expect(within(netflixRow).getByText(money('-55.90'))).toBeInTheDocument();
    expect(
      within(netflixRow).getByText(date('2026-11-15')),
    ).toBeInTheDocument();
    expect(
      within(netflixRow).getByText(
        i18n.t('recurrences.schedule.from', { start: date('2026-10-15') }),
      ),
    ).toBeInTheDocument();
    expect(
      within(await findRow(rent.uuid)).getByText(
        i18n.t('recurrences.schedule.between', {
          start: date('2026-01-05'),
          end: date('2026-12-05'),
        }),
      ),
    ).toBeInTheDocument();
    expect(sent('GET /recurrences')[0].params).toEqual({
      page: 1,
      limit: 20,
      state: 'ACTIVE',
    });
  });

  it('lists active recurrences by default and keeps the state filter required', async () => {
    const { router, sent } = renderRecurrences();

    await findRow(netflix.uuid);
    const search = screen.getByRole('search');
    expect(
      within(search).getByTitle(i18n.t('recurrences.states.ACTIVE')),
    ).toBeInTheDocument();
    expect(search.querySelector('.ant-select-clear')).toBeNull();

    fireEvent.mouseDown(
      within(search).getByLabelText(i18n.t('recurrences.fields.state')),
    );
    fireEvent.click(
      await screen.findByTitle(i18n.t('recurrences.states.PAUSED')),
    );

    await waitFor(() => {
      expect(router.state.location.search).toBe('?state=PAUSED');
    });
    await waitFor(() => {
      expect(sent('GET /recurrences').at(-1)?.params).toEqual({
        page: 1,
        limit: 20,
        state: 'PAUSED',
      });
    });

    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('list.filters.clear') }),
    );

    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
    expect(
      within(search).getByTitle(i18n.t('recurrences.states.ACTIVE')),
    ).toBeInTheDocument();
  });

  it('creates a monthly card charge on the default card', async () => {
    const { sent } = renderRecurrences({
      'POST /recurrences': envelope(netflix, 'Recorrência criada'),
    });

    await findRow(netflix.uuid);
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(i18n.t('recurrences.create.title')),
      }),
    );
    const dialog = await findDialog(i18n.t('recurrences.hints.planned'));
    fireEvent.click(
      within(dialog).getByRole('radio', {
        name: i18n.t('recurrences.targets.CREDIT_CARD'),
      }),
    );
    await waitFor(() => {
      expect(within(dialog).getByTitle(visa.name)).toBeInTheDocument();
    });
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('recurrences.fields.description')),
      { target: { value: 'Netflix' } },
    );
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('recurrences.fields.amount')),
      { target: { value: '55.90' } },
    );
    await chooseOption(
      dialog,
      i18n.t('recurrences.fields.category'),
      groceries.name,
    );
    save(dialog);

    expect(await screen.findByText('Recorrência criada')).toBeInTheDocument();
    expect(requestBody(sent('POST /recurrences')[0])).toEqual({
      type: 'EXPENSE',
      description: 'Netflix',
      amount: expect.stringMatching(/^55\.90?$/) as unknown,
      frequency: 'MONTHLY',
      startDate: '2026-10-29',
      creditCardUuid: visa.uuid,
      categoryUuid: groceries.uuid,
    });
  });

  describe('investment contributions', () => {
    const reserve = buildInvestment({ name: 'Reserva', type: 'RESERVE' });
    const contribution = buildRecurrence({
      uuid: 'e1f2a3b4-1111-4c3e-9f1a-1a2b3c4d5e6f',
      type: 'INVESTMENT_CONTRIBUTION',
      typeLabel: 'Aporte em investimento',
      description: 'Reserva mensal',
      amount: '700.00',
      creditCard: null,
      category: null,
      account: { uuid: nubank.uuid, name: nubank.name, status: 'ACTIVE' },
      investment: {
        uuid: reserve.uuid,
        name: reserve.name,
        type: reserve.type,
        typeLabel: reserve.typeLabel,
        status: 'ACTIVE',
      },
      savingStrategy: {
        minimumRetainedBalance: '200.00',
        additionalContribution: 'REMAINING_SURPLUS',
        additionalContributionLabel: 'Sobra do mês',
      },
    });
    const renderContribution = (routes = {}) =>
      renderWithRoutes(AppRoutes.RECURRENCES, {
        'GET /credit-cards': listPage([visa]),
        'GET /recurrences': listPage([contribution]),
        ...routes,
      });

    it('lists a contribution without a category and shows its investment and strategy', async () => {
      renderContribution();

      const row = await findRow(contribution.uuid);

      expect(
        within(row).getByText(
          i18n.t('transactions.transferRoute', {
            from: nubank.name,
            to: reserve.name,
          }),
        ),
      ).toBeInTheDocument();
      expect(within(row).getByText('—')).toBeInTheDocument();
      expect(
        within(row).getByText(
          i18n.t('recurrences.strategySummary', {
            strategy: 'Sobra do mês',
            amount: money('200.00'),
          }),
        ),
      ).toBeInTheDocument();
      expect(within(row).getByText(money('700.00'))).toBeInTheDocument();
    });

    it('creates a contribution with a saving strategy, asking for no category', async () => {
      const { sent } = renderContribution({
        'GET /investments': listPage([reserve]),
        'POST /recurrences': envelope(contribution, 'Recorrência criada'),
      });

      await findRow(contribution.uuid);
      fireEvent.click(
        screen.getByRole('button', {
          name: new RegExp(i18n.t('recurrences.create.title')),
        }),
      );

      const dialog = await findDialog(i18n.t('recurrences.hints.planned'));

      fireEvent.click(
        within(dialog).getByRole('radio', {
          name: i18n.t('recurrences.types.INVESTMENT_CONTRIBUTION'),
        }),
      );
      await within(dialog).findByLabelText(
        i18n.t('recurrences.fields.investment'),
      );
      await chooseOption(
        dialog,
        i18n.t('recurrences.fields.investment'),
        reserve.name,
      );

      expect(
        within(dialog).queryByLabelText(i18n.t('recurrences.fields.category')),
      ).not.toBeInTheDocument();

      fireEvent.change(
        within(dialog).getByLabelText(i18n.t('recurrences.fields.description')),
        { target: { value: 'Reserva mensal' } },
      );
      fireEvent.change(
        within(dialog).getByLabelText(i18n.t('recurrences.fields.amount')),
        { target: { value: '700.00' } },
      );
      fireEvent.click(within(dialog).getByRole('switch'));
      fireEvent.change(
        await within(dialog).findByLabelText(
          i18n.t('recurrences.fields.minimumRetainedBalance'),
        ),
        { target: { value: '200.00' } },
      );
      await waitFor(() => {
        expect(within(dialog).getByTitle(nubank.name)).toBeInTheDocument();
      });
      save(dialog);

      expect(await screen.findByText('Recorrência criada')).toBeInTheDocument();
      expect(requestBody(sent('POST /recurrences')[0])).toEqual({
        type: 'INVESTMENT_CONTRIBUTION',
        description: 'Reserva mensal',
        amount: expect.stringMatching(/^700(\.00?)?$/) as unknown,
        frequency: 'MONTHLY',
        startDate: '2026-10-29',
        accountUuid: nubank.uuid,
        investmentUuid: reserve.uuid,
        savingStrategy: {
          minimumRetainedBalance: expect.stringMatching(
            /^200(\.00?)?$/,
          ) as unknown,
          additionalContribution: 'REMAINING_SURPLUS',
        },
      });
    });

    describe('description', () => {
      const travel = buildInvestment({
        uuid: '7a1b2c3d-8888-4c3e-9f1a-1a2b3c4d5e6f',
      });

      const openContributionForm = async () => {
        await findRow(contribution.uuid);
        fireEvent.click(
          screen.getByRole('button', {
            name: new RegExp(i18n.t('recurrences.create.title')),
          }),
        );
        const dialog = await findDialog(i18n.t('recurrences.hints.planned'));
        fireEvent.click(
          within(dialog).getByRole('radio', {
            name: i18n.t('recurrences.types.INVESTMENT_CONTRIBUTION'),
          }),
        );
        await within(dialog).findByLabelText(
          i18n.t('recurrences.fields.investment'),
        );

        return dialog;
      };

      const descriptionInput = (dialog: HTMLElement) =>
        within(dialog).getByLabelText(i18n.t('recurrences.fields.description'));

      it('takes the name of the chosen investment while left untouched', async () => {
        const { sent } = renderContribution({
          'GET /investments': listPage([reserve, travel]),
          'POST /recurrences': envelope(contribution, 'Recorrência criada'),
        });

        const dialog = await openContributionForm();

        expect(
          within(dialog).getByText(
            i18n.t('recurrences.hints.descriptionFromInvestment'),
          ),
        ).toBeInTheDocument();

        await chooseOption(
          dialog,
          i18n.t('recurrences.fields.investment'),
          reserve.name,
        );

        expect(descriptionInput(dialog)).toHaveValue(reserve.name);

        await chooseOption(
          dialog,
          i18n.t('recurrences.fields.investment'),
          travel.name,
        );

        expect(descriptionInput(dialog)).toHaveValue(travel.name);

        fireEvent.change(
          within(dialog).getByLabelText(i18n.t('recurrences.fields.amount')),
          { target: { value: '700.00' } },
        );
        await waitFor(() => {
          expect(within(dialog).getByTitle(nubank.name)).toBeInTheDocument();
        });
        save(dialog);

        expect(
          await screen.findByText('Recorrência criada'),
        ).toBeInTheDocument();
        expect(requestBody(sent('POST /recurrences')[0])).toMatchObject({
          type: 'INVESTMENT_CONTRIBUTION',
          description: travel.name,
          investmentUuid: travel.uuid,
        });
      });

      it('keeps a description the user typed', async () => {
        renderContribution({ 'GET /investments': listPage([reserve, travel]) });

        const dialog = await openContributionForm();

        fireEvent.change(descriptionInput(dialog), {
          target: { value: 'Reserva mensal' },
        });
        await chooseOption(
          dialog,
          i18n.t('recurrences.fields.investment'),
          reserve.name,
        );

        expect(descriptionInput(dialog)).toHaveValue('Reserva mensal');
      });
    });

    it('offers no saving strategy for another frequency', async () => {
      renderContribution({ 'GET /investments': listPage([reserve]) });

      await findRow(contribution.uuid);
      fireEvent.click(
        screen.getByRole('button', {
          name: new RegExp(i18n.t('recurrences.create.title')),
        }),
      );

      const dialog = await findDialog(i18n.t('recurrences.hints.planned'));

      fireEvent.click(
        within(dialog).getByRole('radio', {
          name: i18n.t('recurrences.types.INVESTMENT_CONTRIBUTION'),
        }),
      );

      expect(await within(dialog).findByRole('switch')).toBeInTheDocument();

      await chooseOption(
        dialog,
        i18n.t('recurrences.fields.frequency'),
        i18n.t('recurrences.frequencies.WEEKLY'),
      );

      await waitFor(() => {
        expect(within(dialog).queryByRole('switch')).not.toBeInTheDocument();
      });
    });

    it('edits a contribution showing its investment, with no category request', async () => {
      const { sent } = renderContribution({
        [`PATCH /recurrences/${contribution.uuid}`]: envelope(
          contribution,
          'Recorrência atualizada',
        ),
      });

      await clickRowAction(
        contribution.uuid,
        i18n.t('recurrences.actions.edit', {
          description: contribution.description,
        }),
      );

      const dialog = await findDialog(i18n.t('recurrences.hints.editLocked'));

      expect(
        within(dialog).getByLabelText(i18n.t('recurrences.fields.investment')),
      ).toBeDisabled();
      expect(
        within(dialog).queryByLabelText(i18n.t('recurrences.fields.category')),
      ).not.toBeInTheDocument();

      save(dialog);

      expect(
        await screen.findByText('Recorrência atualizada'),
      ).toBeInTheDocument();

      const body = requestBody(
        sent(`PATCH /recurrences/${contribution.uuid}`)[0],
      );

      expect(body).not.toHaveProperty('amount');
      expect(body).not.toHaveProperty('categoryUuid');
      expect(body).toMatchObject({
        savingStrategy: {
          minimumRetainedBalance: '200.00',
          additionalContribution: 'REMAINING_SURPLUS',
        },
      });
    });

    it('shows the occurrences of a contribution', async () => {
      renderContribution({
        [`GET /recurrences/${contribution.uuid}/occurrences`]: listPage([
          buildRecurrenceOccurrence({
            description: contribution.description,
            amount: '700.00',
            invoiceMonth: null,
            movementUuid: 'movement-uuid',
          }),
        ]),
      });

      await clickRowAction(
        contribution.uuid,
        i18n.t('recurrences.actions.occurrences', {
          description: contribution.description,
        }),
      );

      const dialog = await findDialog(
        i18n.t('recurrences.occurrences.contributionHint', {
          investment: reserve.name,
        }),
      );

      expect(
        await within(dialog).findByText(money('700.00')),
      ).toBeInTheDocument();
    });
  });

  it('offers neither card charges nor contributions without READ on cards and investments', async () => {
    const { sent } = renderRecurrences({
      'GET /users/me/abilities': envelope(
        financialAbilitiesWithout('CREDIT_CARD', 'INVESTMENT'),
      ),
    });

    await findRow(netflix.uuid);
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(i18n.t('recurrences.create.title')),
      }),
    );
    const dialog = await findDialog(i18n.t('recurrences.hints.planned'));

    expect(
      within(dialog).getByRole('radio', {
        name: i18n.t('recurrences.targets.ACCOUNT'),
      }),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('radio', {
        name: i18n.t('recurrences.targets.CREDIT_CARD'),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('radio', {
        name: i18n.t('recurrences.types.INVESTMENT_CONTRIBUTION'),
      }),
    ).not.toBeInTheDocument();
    expect(sent('GET /credit-cards')).toHaveLength(0);
    expect(sent('GET /investments')).toHaveLength(0);
  });

  it('hides the recurrence forms without READ on accounts', async () => {
    const { sent } = renderRecurrences({
      'GET /users/me/abilities': envelope(financialAbilitiesWithout('ACCOUNT')),
    });

    const row = await findRow(netflix.uuid);
    expect(
      screen.queryByRole('button', {
        name: new RegExp(i18n.t('recurrences.create.title')),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole('button', {
        name: i18n.t('recurrences.actions.edit', {
          description: netflix.description,
        }),
      }),
    ).not.toBeInTheDocument();
    expect(
      within(row).getByRole('button', {
        name: i18n.t('recurrences.actions.end', {
          description: netflix.description,
        }),
      }),
    ).toBeInTheDocument();
    expect(sent('GET /accounts')).toHaveLength(0);
  });

  it('offers only accounts for income', async () => {
    renderRecurrences();

    await findRow(netflix.uuid);
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(i18n.t('recurrences.create.title')),
      }),
    );
    const dialog = await findDialog(i18n.t('recurrences.hints.planned'));
    fireEvent.click(
      within(dialog).getByRole('radio', {
        name: i18n.t('transactions.types.INCOME'),
      }),
    );

    expect(
      await within(dialog).findByText(
        i18n.t('recurrences.hints.cardOnlyExpense'),
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('radio', {
        name: i18n.t('recurrences.targets.CREDIT_CARD'),
      }),
    ).toBeDisabled();
    expect(
      within(dialog).getByLabelText(
        i18n.t('transactions.accountLabels.INCOME'),
      ),
    ).toBeInTheDocument();
  });

  it('edits every planned occurrence with only the editable fields', async () => {
    const { sent } = renderRecurrences({
      [`PATCH /recurrences/${rent.uuid}`]: envelope(rent, 'Atualizada'),
    });

    await clickRowAction(
      rent.uuid,
      i18n.t('recurrences.actions.edit', { description: 'Aluguel' }),
    );
    const dialog = await findDialog(i18n.t('recurrences.hints.editLocked'));
    expect(
      within(dialog).queryByLabelText(i18n.t('recurrences.fields.frequency')),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).getByLabelText(i18n.t('recurrences.fields.from')),
    ).toHaveValue(date('2026-10-29'));
    fireEvent.click(
      within(dialog).getByRole('radio', {
        name: i18n.t('recurrences.scopes.ALL'),
      }),
    );
    await waitFor(() => {
      expect(
        within(dialog).queryByLabelText(i18n.t('recurrences.fields.from')),
      ).not.toBeInTheDocument();
    });
    fireEvent.change(
      within(dialog).getByLabelText(i18n.t('recurrences.fields.amount')),
      { target: { value: '1600' } },
    );
    save(dialog);

    expect(await screen.findByText('Atualizada')).toBeInTheDocument();
    expect(requestBody(sent(`PATCH /recurrences/${rent.uuid}`)[0])).toEqual({
      scope: 'ALL',
      description: 'Aluguel',
      amount: expect.stringMatching(/^1600(\.00?)?$/) as unknown,
      notes: null,
    });
  });

  it('ends a card recurrence from a chosen invoice month', async () => {
    const { sent } = renderRecurrences({
      [`PUT /recurrences/${netflix.uuid}/end`]: envelope(
        { ...netflix, endDate: '2026-11-04' },
        'Recorrência encerrada',
      ),
    });

    await clickRowAction(
      netflix.uuid,
      i18n.t('recurrences.actions.end', { description: 'Netflix' }),
    );
    const dialog = await findDialog(i18n.t('recurrences.end.history'));
    expect(
      within(dialog).getByText(i18n.t('recurrences.hints.endFromInvoiceMonth')),
    ).toBeInTheDocument();
    const monthInput = within(dialog).getByLabelText(
      i18n.t('recurrences.fields.endFromInvoiceMonth'),
    );
    fireEvent.mouseDown(monthInput);
    fireEvent.change(monthInput, { target: { value: '12/2026' } });
    fireEvent.keyDown(monthInput, { key: 'Enter' });
    save(dialog);

    expect(
      await screen.findByText('Recorrência encerrada'),
    ).toBeInTheDocument();
    expect(
      requestBody(sent(`PUT /recurrences/${netflix.uuid}/end`)[0]),
    ).toEqual({ fromInvoiceMonth: '2026-12-01' });
  });

  it('ends an account recurrence from today by default', async () => {
    const { sent } = renderRecurrences({
      [`PUT /recurrences/${rent.uuid}/end`]: envelope(rent, 'Encerrada'),
    });

    await clickRowAction(
      rent.uuid,
      i18n.t('recurrences.actions.end', { description: 'Aluguel' }),
    );
    save(await findDialog(i18n.t('recurrences.end.history')));

    expect(await screen.findByText('Encerrada')).toBeInTheDocument();
    expect(requestBody(sent(`PUT /recurrences/${rent.uuid}/end`)[0])).toEqual({
      from: '2026-10-29',
    });
  });

  it('explains what ending the entire recurrence keeps', async () => {
    const { sent } = renderRecurrences({
      [`PUT /recurrences/${rent.uuid}/end`]: envelope(rent, 'Encerrada'),
    });

    await clickRowAction(
      rent.uuid,
      i18n.t('recurrences.actions.end', { description: 'Aluguel' }),
    );
    const dialog = await findDialog(i18n.t('recurrences.end.history'));
    fireEvent.click(
      within(dialog).getByRole('radio', {
        name: i18n.t('recurrences.endModes.ENTIRE'),
      }),
    );

    expect(
      await within(dialog).findByText(i18n.t('recurrences.hints.endEntire')),
    ).toBeInTheDocument();
    save(dialog);

    expect(await screen.findByText('Encerrada')).toBeInTheDocument();
    expect(requestBody(sent(`PUT /recurrences/${rent.uuid}/end`)[0])).toEqual(
      {},
    );
  });

  describe('dates of an occurrence of a recurrence that ended', () => {
    const endedRent = {
      ...rent,
      state: 'ENDED' as const,
      stateLabel: 'Encerrada',
      endDate: '2026-10-28',
      nextOccurrenceDate: null,
    };
    const planned = buildRecurrenceOccurrence({
      occurrenceDate: '2026-10-20',
      date: '2026-10-20',
    });
    const rentOccurrences = `/recurrences/${rent.uuid}/occurrences`;
    const occurrencePath = `${rentOccurrences}/${planned.uuid}`;

    const openPlannedAction = async (
      routes: Record<string, unknown>,
      action:
        | 'recurrences.actions.confirmOccurrence'
        | 'recurrences.actions.editOccurrence',
    ) => {
      const rendered = renderRecurrences({
        'GET /recurrences': listPage([endedRent]),
        [`GET ${rentOccurrences}`]: listPage([planned]),
        ...routes,
      });

      await clickRowAction(
        rent.uuid,
        i18n.t('recurrences.actions.occurrences', { description: 'Aluguel' }),
      );
      await findDialog(i18n.t('recurrences.occurrences.accountHint'));
      fireEvent.click(
        within(await findRow(planned.uuid)).getByRole('button', {
          name: i18n.t(action, { date: date('2026-10-20') }),
        }),
      );

      return rendered;
    };

    it('refuses to reschedule past the end date', async () => {
      const { sent } = await openPlannedAction(
        {
          [`PATCH ${occurrencePath}`]: envelope(
            { ...planned, date: '2026-10-28' },
            'Ocorrência atualizada',
          ),
        },
        'recurrences.actions.editOccurrence',
      );
      const dialog = await findDialog(
        i18n.t('recurrences.editOccurrence.endDateLimit', {
          date: date('2026-10-28'),
        }),
      );
      const dateInput = within(dialog).getByLabelText(
        i18n.t('recurrences.fields.expectedDate'),
      );

      const type = (value: string) => {
        fireEvent.mouseDown(dateInput);
        fireEvent.change(dateInput, { target: { value: date(value) } });
        fireEvent.keyDown(dateInput, { key: 'Enter' });
      };

      type('2026-10-29');
      save(dialog);

      expect(
        await within(dialog).findByText(
          i18n.t('recurrences.validation.occurrenceAfterEnd', {
            date: date('2026-10-28'),
          }),
        ),
      ).toBeInTheDocument();
      expect(sent(`PATCH ${occurrencePath}`)).toHaveLength(0);

      type('2026-10-28');
      save(dialog);

      expect(
        await screen.findByText('Ocorrência atualizada'),
      ).toBeInTheDocument();
      expect(requestBody(sent(`PATCH ${occurrencePath}`)[0])).toMatchObject({
        date: '2026-10-28',
      });
    });

    it('confirms with a completion date after the end date', async () => {
      const { sent } = await openPlannedAction(
        {
          [`PUT ${occurrencePath}/confirmation`]: envelope(
            { ...planned, state: 'COMPLETED', completedOn: '2026-10-29' },
            'Ocorrência confirmada',
          ),
        },
        'recurrences.actions.confirmOccurrence',
      );
      const dialog = await findDialog(i18n.t('recurrences.confirm.dateHint'));

      expect(
        within(dialog).getByLabelText(
          i18n.t('transactions.fields.completedOn'),
        ),
      ).toHaveValue(date('2026-10-29'));
      save(dialog);

      expect(
        await screen.findByText('Ocorrência confirmada'),
      ).toBeInTheDocument();
      expect(
        requestBody(sent(`PUT ${occurrencePath}/confirmation`)[0]),
      ).toMatchObject({ date: '2026-10-29' });
    });
  });

  it('confirms a planned card charge with an edited amount', async () => {
    const { sent } = renderRecurrences({
      [`PUT ${occurrencesPath}/${plannedCharge.uuid}/confirmation`]: envelope(
        { ...plannedCharge, state: 'COMPLETED', amount: '59.90' },
        'Ocorrência confirmada',
      ),
    });

    const occurrences = await openOccurrences();
    const plannedRow = await findRow(plannedCharge.uuid);
    expect(
      within(plannedRow).getByText(
        formatMonthLabel({ year: 2026, month: 12 }, i18n.language),
      ),
    ).toBeInTheDocument();
    expect(
      within(await findRow(confirmedCharge.uuid)).queryByRole('button', {
        name: i18n.t('recurrences.actions.confirmOccurrence', {
          date: date('2026-10-15'),
        }),
      }),
    ).not.toBeInTheDocument();
    expect(sent(`GET ${occurrencesPath}`)[0].params).toEqual({
      page: 1,
      limit: 20,
    });

    fireEvent.click(
      within(occurrences).getByRole('button', {
        name: i18n.t('recurrences.actions.confirmOccurrence', {
          date: date('2026-11-15'),
        }),
      }),
    );
    const dialog = await findDialog(
      i18n.t('recurrences.confirm.cardDescription', { description: 'Netflix' }),
    );
    const amount = within(dialog).getByLabelText(
      i18n.t('recurrences.fields.amount'),
    );
    expect(amount).toHaveValue(money('55.90').replace(/^R\$\s*/, ''));
    expect(
      within(dialog).getByLabelText(i18n.t('creditCards.fields.purchaseDate')),
    ).toHaveValue(date('2026-11-15'));
    fireEvent.change(amount, { target: { value: '59.90' } });
    save(dialog);

    expect(
      await screen.findByText('Ocorrência confirmada'),
    ).toBeInTheDocument();
    expect(
      requestBody(
        sent(`PUT ${occurrencesPath}/${plannedCharge.uuid}/confirmation`)[0],
      ),
    ).toEqual({
      amount: expect.stringMatching(/^59\.90?$/) as unknown,
      date: '2026-11-15',
    });
  });

  it('skips a planned occurrence after a warning', async () => {
    const { sent } = renderRecurrences({
      [`PUT ${occurrencesPath}/${plannedCharge.uuid}/cancellation`]: envelope(
        { ...plannedCharge, state: 'CANCELED', stateLabel: 'Cancelada' },
        'Ocorrência pulada',
      ),
    });

    const occurrences = await openOccurrences();
    await findRow(plannedCharge.uuid);
    fireEvent.click(
      within(occurrences).getByRole('button', {
        name: i18n.t('recurrences.actions.skipOccurrence', {
          date: date('2026-11-15'),
        }),
      }),
    );
    const warning = await findDialog(i18n.t('recurrences.skip.title'));
    fireEvent.click(
      within(warning).getByRole('button', {
        name: i18n.t('recurrences.skip.confirm'),
      }),
    );

    expect(await screen.findByText('Ocorrência pulada')).toBeInTheDocument();
    expect(
      sent(`PUT ${occurrencesPath}/${plannedCharge.uuid}/cancellation`),
    ).toHaveLength(1);
  });

  it.each([
    ['card', netflix, 'recurrences.occurrences.cardHint'] as const,
    ['account', rent, 'recurrences.occurrences.accountHint'] as const,
  ])(
    'locks an ended %s recurrence but keeps its planned occurrences manageable',
    async (_target, recurrence, hint) => {
      const { uuid, description } = recurrence;
      const planned = buildRecurrenceOccurrence({
        occurrenceDate: '2026-10-20',
        date: '2026-10-20',
      });

      renderRecurrences({
        'GET /recurrences': listPage([
          {
            ...recurrence,
            state: 'ENDED',
            stateLabel: 'Encerrada',
            endDate: '2026-10-28',
            nextOccurrenceDate: null,
          },
        ]),
        [`GET /recurrences/${uuid}/occurrences`]: listPage([
          confirmedCharge,
          planned,
        ]),
      });

      const row = await findRow(uuid);
      for (const action of [
        'recurrences.actions.edit',
        'recurrences.actions.pause',
        'recurrences.actions.resume',
        'recurrences.actions.end',
      ] as const) {
        expect(
          within(row).queryByRole('button', {
            name: i18n.t(action, { description }),
          }),
        ).not.toBeInTheDocument();
      }

      await clickRowAction(
        uuid,
        i18n.t('recurrences.actions.occurrences', { description }),
      );
      await findDialog(i18n.t(hint));

      const plannedRow = await findRow(planned.uuid);
      const plannedDate = date('2026-10-20');
      for (const action of [
        'recurrences.actions.confirmOccurrence',
        'recurrences.actions.editOccurrence',
        'recurrences.actions.skipOccurrence',
      ] as const) {
        expect(
          within(plannedRow).getByRole('button', {
            name: i18n.t(action, { date: plannedDate }),
          }),
        ).toBeEnabled();
      }
      expect(
        within(await findRow(confirmedCharge.uuid)).queryByRole('button'),
      ).not.toBeInTheDocument();
    },
  );

  it('pauses a recurrence after a warning', async () => {
    const { sent } = renderRecurrences({
      [`PUT /recurrences/${netflix.uuid}/state`]: envelope(
        { ...netflix, state: 'PAUSED', stateLabel: 'Pausada' },
        'Recorrência pausada',
      ),
    });

    await clickRowAction(
      netflix.uuid,
      i18n.t('recurrences.actions.pause', { description: 'Netflix' }),
    );
    const warning = await findDialog(i18n.t('recurrences.pause.title'));
    fireEvent.click(
      within(warning).getByRole('button', {
        name: i18n.t('recurrences.pause.confirm'),
      }),
    );

    expect(await screen.findByText('Recorrência pausada')).toBeInTheDocument();
    expect(
      requestBody(sent(`PUT /recurrences/${netflix.uuid}/state`)[0]),
    ).toEqual({ state: 'PAUSED' });
  });

  it('sorts recurrences on the server while keeping the filters', async () => {
    const { router, sent } = renderWithRoutes(
      `${AppRoutes.RECURRENCES}?page=2&type=EXPENSE`,
      {
        'GET /credit-cards': listPage([visa]),
        'GET /recurrences': listPage([netflix, rent]),
      },
    );
    await findRow(netflix.uuid);

    await expectHeaderSortCycle(
      columnHeader(i18n.t('recurrences.fields.amount')),
      () => sent('GET /recurrences').at(-1)?.params,
      'amount',
    );
    expect(sent('GET /recurrences').at(-1)?.params).toMatchObject({
      page: 1,
      type: 'EXPENSE',
    });
    expect(router.state.location.search).toContain('type=EXPENSE');
    expect(router.state.location.search).not.toContain('page=');
    expectSortableHeaders([
      i18n.t('recurrences.fields.description'),
      i18n.t('recurrences.fields.type'),
      i18n.t('recurrences.fields.state'),
    ]);
  });
});
