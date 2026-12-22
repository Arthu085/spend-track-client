import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes } from '@/core/router/app-routes';
import {
  chooseOption,
  envelope,
  groceries,
  listPage,
  renderWithRoutes,
  save,
  type StubRoutes,
} from '@/modules/credit-cards/presentation/__tests__/credit-card-test-support';
import type { SimulatedItem } from '@/modules/simulations/domain/simulation.schema';
import { formatMonthLabel, monthRefOfDate } from '@/shared/date/month-ref';
import { formatMoney } from '@/shared/money/money';
import { buildCreditCard } from '@/test/credit-card-fixture';
import { financialAbilitiesWithout } from '@/test/financial-abilities';
import { findDialog } from '@/test/find-dialog';
import { requestBody } from '@/test/http-stub';
import { createMatchMedia } from '@/test/match-media';
import { buildRecurrence } from '@/test/recurrence-fixture';
import {
  buildMonthFigures,
  buildSimulatedMonth,
  buildSimulation,
} from '@/test/simulation-fixture';

const card = buildCreditCard({ isDefault: true });
const money = (amount: string) => formatMoney(amount, i18n.language);
const monthLabel = (month: string) =>
  formatMonthLabel(monthRefOfDate(month), i18n.language);

const simulateLaptop = (items: SimulatedItem[]) =>
  buildSimulation(
    items.length === 0
      ? {}
      : {
          months: [
            buildSimulatedMonth('2026-10-01'),
            buildSimulatedMonth('2026-11-01', {
              simulated: buildMonthFigures({
                creditCards: '2487.65',
                result: '-500.00',
                closing: '-321.00',
              }),
              entries: [
                {
                  type: 'CARD_PURCHASE',
                  description: 'Laptop',
                  amount: '2000.00',
                  occurrences: 1,
                  installment: { number: 1, count: 18 },
                },
              ],
            }),
          ],
          remainingInstallments: [
            { description: 'Laptop', installments: 6, amount: '12000.00' },
          ],
        },
  );

const itemsOf = (config: Parameters<typeof requestBody>[0]) =>
  (requestBody(config) as { items: SimulatedItem[] }).items;

const renderSimulator = (routes: StubRoutes = {}) =>
  renderWithRoutes(AppRoutes.SIMULATOR, {
    'GET /credit-cards': listPage([card]),
    [`GET /credit-cards/${card.uuid}`]: envelope(card),
    'POST /simulations': (config) => envelope(simulateLaptop(itemsOf(config))),
    ...routes,
  });

const clickButton = async (name: string) => {
  fireEvent.click(
    await screen.findByRole('button', { name: new RegExp(name) }),
  );
};

const fill = (dialog: HTMLElement, label: string, value: string) => {
  fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
};

const addLaptop = async () => {
  await clickButton(i18n.t('simulations.actions.add'));
  const dialog = await findDialog(i18n.t('simulations.add.title'));
  await within(dialog).findByTitle(card.name);
  fill(dialog, i18n.t('simulations.fields.description'), 'Laptop');
  fill(dialog, i18n.t('simulations.fields.totalAmount'), '36000.00');
  fill(dialog, i18n.t('simulations.fields.installmentCount'), '18');
  fireEvent.click(
    within(dialog).getByRole('button', {
      name: i18n.t('simulations.add.submit'),
    }),
  );
  await screen.findByText('Laptop 1/18');
};

describe('SimulatorPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-29T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows the coming months as they are before anything is simulated', async () => {
    const { sent } = renderSimulator();

    expect(
      await screen.findByText(i18n.t('simulations.items.empty')),
    ).toBeInTheDocument();
    expect(
      (await screen.findAllByText(monthLabel('2026-11-01'))).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(i18n.t('simulations.scenarios.simulated')),
    ).not.toBeInTheDocument();
    expect(itemsOf(sent('POST /simulations')[0])).toEqual([]);
  });

  it('compares each month with and without a purchase in installments', async () => {
    const { sent } = renderSimulator();

    await addLaptop();

    expect(itemsOf(sent('POST /simulations')[1])).toEqual([
      {
        type: 'CARD_PURCHASE',
        description: 'Laptop',
        amount: '36000',
        startDate: '2026-10-29',
        creditCardUuid: card.uuid,
        installmentCount: 18,
      },
    ]);
    expect(
      screen.getAllByText(i18n.t('simulations.scenarios.simulated')).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(money('2487.65'))).toBeInTheDocument();
    expect(
      screen.getByText(
        i18n.t('simulations.summary.negativeBalance', {
          month: monthLabel('2026-11-01'),
          amount: money('-321.00'),
        }),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        i18n.t('simulations.summary.remainingInstallments', {
          count: 6,
          description: 'Laptop',
          month: monthLabel('2026-11-01'),
          amount: money('12000.00'),
        }),
      ),
    ).toBeInTheDocument();
  });

  it('leaves an item out while it is switched off and forgets it when removed', async () => {
    const { sent } = renderSimulator();
    await addLaptop();
    const toggle = screen.getByRole('switch', {
      name: i18n.t('simulations.actions.toggle', { description: 'Laptop' }),
    });

    fireEvent.click(toggle);
    await waitFor(() =>
      expect(screen.queryByText('Laptop 1/18')).not.toBeInTheDocument(),
    );
    expect(toggle).not.toBeChecked();

    fireEvent.click(toggle);
    expect(await screen.findByText('Laptop 1/18')).toBeInTheDocument();

    await clickButton(
      i18n.t('simulations.actions.remove', { description: 'Laptop' }),
    );
    expect(
      await screen.findByText(i18n.t('simulations.items.empty')),
    ).toBeInTheDocument();
    expect(sent('POST /credit-card-purchases/batch')).toHaveLength(0);
  });

  it('restarts the simulation from the registered months', async () => {
    renderSimulator();
    await addLaptop();

    await clickButton(i18n.t('simulations.actions.restart'));

    expect(
      await screen.findByText(i18n.t('simulations.items.empty')),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.queryByText(i18n.t('simulations.scenarios.simulated')),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('button', {
        name: new RegExp(i18n.t('simulations.actions.restart')),
      }),
    ).not.toBeInTheDocument();
  });

  it('shows one card per month on a phone', async () => {
    vi.stubGlobal('matchMedia', createMatchMedia(390));
    renderSimulator();

    await addLaptop();

    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(
      screen.getByText(
        i18n.t('simulations.comparison.restOfMonth', {
          month: monthLabel('2026-10-01'),
        }),
      ),
    ).toBeInTheDocument();
  });

  it('opens the purchase form already filled in to record the item', async () => {
    renderSimulator();
    await addLaptop();

    await clickButton(
      i18n.t('simulations.actions.registerItem', { description: 'Laptop' }),
    );

    const dialog = await findDialog(
      i18n.t('creditCards.purchases.create.title'),
    );
    expect(within(dialog).getByDisplayValue('Laptop')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('18')).toBeInTheDocument();
  });

  it('drops a recurring expense from the simulation once it is registered', async () => {
    const { sent } = renderSimulator({
      'POST /recurrences': envelope(buildRecurrence()),
    });
    await clickButton(i18n.t('simulations.actions.add'));
    const form = await findDialog(i18n.t('simulations.add.title'));
    fireEvent.click(
      within(form).getByLabelText(i18n.t('simulations.types.EXPENSE')),
    );
    await within(form).findByLabelText(i18n.t('simulations.fields.amount'));
    fill(form, i18n.t('simulations.fields.description'), 'Gym');
    fill(form, i18n.t('simulations.fields.amount'), '120.00');
    fireEvent.click(
      within(form).getByRole('button', {
        name: i18n.t('simulations.add.submit'),
      }),
    );

    await clickButton(
      i18n.t('simulations.actions.registerItem', { description: 'Gym' }),
    );
    const dialog = await findDialog(i18n.t('recurrences.create.title'));
    await chooseOption(
      dialog,
      i18n.t('recurrences.fields.category'),
      groceries.name,
    );
    save(dialog);

    expect(
      await screen.findByText(i18n.t('simulations.items.empty')),
    ).toBeInTheDocument();
    expect(requestBody(sent('POST /recurrences')[0])).toMatchObject({
      type: 'EXPENSE',
      description: 'Gym',
      amount: '120',
      frequency: 'MONTHLY',
      startDate: '2026-10-29',
    });
  });

  it('offers no card or registration to a user who can only read the dashboard', async () => {
    const { sent } = renderSimulator({
      'GET /users/me/abilities': envelope([
        { action: 'READ', subject: 'DASHBOARD' },
      ]),
    });
    await clickButton(i18n.t('simulations.actions.add'));
    const dialog = await findDialog(i18n.t('simulations.add.title'));

    expect(
      within(dialog).queryByLabelText(
        i18n.t('simulations.types.CARD_PURCHASE'),
      ),
    ).not.toBeInTheDocument();
    fill(dialog, i18n.t('simulations.fields.description'), 'Gym');
    fill(dialog, i18n.t('simulations.fields.amount'), '120.00');
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: i18n.t('simulations.add.submit'),
      }),
    );

    expect(
      await screen.findByRole('button', {
        name: i18n.t('simulations.actions.edit', { description: 'Gym' }),
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(i18n.t('simulations.actions.register')),
    ).not.toBeInTheDocument();
    expect(sent('GET /credit-cards')).toHaveLength(0);
  });

  it('forbids the page without READ on the dashboard', async () => {
    const { sent } = renderSimulator({
      'GET /users/me/abilities': envelope(
        financialAbilitiesWithout('DASHBOARD'),
      ),
    });

    expect(
      await screen.findByText(i18n.t('forbidden.title')),
    ).toBeInTheDocument();
    expect(sent('POST /simulations')).toHaveLength(0);
  });

  it('shows the API message when the simulation fails', async () => {
    renderSimulator({
      'POST /simulations': {
        status: 422,
        data: {
          message: 'Choose a date from this month on.',
        },
      },
    });

    expect(
      await screen.findByText('Choose a date from this month on.'),
    ).toBeInTheDocument();
  });
});
