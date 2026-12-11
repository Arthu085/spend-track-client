import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from '@/core/http/http-client';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes } from '@/core/router/app-routes';
import { dashboardCardTitles } from '@/modules/dashboard/presentation/components/dashboard-card-titles';
import type { TransactionCategory } from '@/modules/transaction-categories/domain/transaction-category.schema';
import type { UserDetail } from '@/modules/users/domain/user.schema';
import { findDialog } from '@/test/find-dialog';
import {
  csrfResponse,
  requestBody,
  requestKey,
  type StubResponse,
  stubHttpRoutes,
} from '@/test/http-stub';
import { createMatchMedia } from '@/test/match-media';
import { renderRoute } from '@/test/render-route';
import {
  columnHeader,
  expectHeaderSortCycle,
  expectSortableHeaders,
} from '@/test/list-sorting';
import {
  type DashboardCard,
  dashboardCardSchema,
  type Preferences,
} from '../../domain/preferences.schema';
import { financialAbilities } from '@/test/financial-abilities';

const sessionUser: UserDetail = {
  uuid: '6f1c2a54-2d0e-4a4b-9a43-2f1f1d7c9b10',
  name: 'Ada Lovelace',
  status: 'ACTIVE',
  statusLabel: 'Ativo',
  roles: [],
  email: 'ada@example.com',
  emailConfirmedAt: '2026-01-01T00:00:00.000Z',
  creatorName: null,
  updaterName: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const defaults: Preferences = {
  spendingPerspective: 'PURCHASE_DATE',
  spendingPerspectiveLabel: 'Data da compra',
  defaultMonth: 'CURRENT',
  defaultMonthLabel: 'Mês atual',
  availableBalanceMode: 'CUMULATIVE',
  availableBalanceModeLabel: 'Acumulado',
  collapsedDashboardCards: [],
  updatedAt: null,
};

const food: TransactionCategory = {
  uuid: '3a1b2c3d-1111-4c3e-9f1a-1a2b3c4d5e6f',
  name: 'Alimentação',
  kind: 'EXPENSE',
  kindLabel: 'Despesa',
  scope: 'GLOBAL',
  scopeLabel: 'Global',
  color: null,
  status: 'ACTIVE',
  statusLabel: 'Ativo',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const pets: TransactionCategory = {
  ...food,
  uuid: '4b2c3d4e-2222-4c3e-9f1a-1a2b3c4d5e6f',
  name: 'Pets',
  scope: 'PERSONAL',
  scopeLabel: 'Pessoal',
  color: '#13C2C2',
};

const envelope = (data: unknown, message?: string): StubResponse => ({
  status: 200,
  data: { data, meta: message ? { message } : {} },
});

const listPage = <T,>(
  items: T[],
  page = 1,
  total = items.length,
): StubResponse => ({
  status: 200,
  data: { data: items, meta: { total, page, limit: 20 } },
});

const renderSettings = (
  routes: Record<
    string,
    StubResponse | ((config: InternalAxiosRequestConfig) => StubResponse)
  > = {},
  path: string = AppRoutes.FINANCIAL_SETTINGS,
) => {
  const requests = stubHttpRoutes(httpClient, {
    'GET /auth/csrf': csrfResponse('csrf-token'),
    'GET /users/me': envelope(sessionUser),
    'GET /users/me/abilities': envelope(financialAbilities),
    'GET /users/me/change-requests': envelope([]),
    'GET /preferences': envelope(defaults),
    'GET /transaction-categories': listPage([food, pets]),
    ...routes,
  });
  const rendered = renderRoute(path);
  const sent = (key: string) =>
    requests.filter((request) => requestKey(request) === key);

  return { ...rendered, sent };
};

// Ant Design gives every generated radio group the same name under test, so the
// native checked state leaks between groups; read the wrapper state instead.
const expectSelected = (radio: HTMLElement, selected: boolean) => {
  const wrapper = radio.closest('label');

  if (selected) {
    expect(wrapper).toHaveClass('ant-radio-wrapper-checked');
  } else {
    expect(wrapper).not.toHaveClass('ant-radio-wrapper-checked');
  }
};

const findRow = (uuid: string) =>
  waitFor(() => {
    const row = document.querySelector<HTMLElement>(
      `tr[data-row-key="${uuid}"]`,
    );

    if (!row) {
      throw new Error('Row not found');
    }

    return row;
  });

const findDashboardCardColumns = async () =>
  Promise.all(
    dashboardCardSchema.options.map(async (card) => {
      const group = await screen.findByRole('radiogroup', {
        name: i18n.t(dashboardCardTitles[card]),
      });
      const column = group.closest<HTMLElement>('.ant-col');

      if (!column) {
        throw new Error('Column not found');
      }

      return column;
    }),
  );

describe('FinancialSettingsPage', () => {
  it('saves a preference as soon as it changes', async () => {
    const { sent } = renderSettings({
      'PATCH /preferences': envelope(
        { ...defaults, defaultMonth: 'NEXT', defaultMonthLabel: 'Próximo mês' },
        'Preferências salvas',
      ),
    });

    const nextMonth = await screen.findByRole('radio', {
      name: i18n.t('preferences.defaultMonths.NEXT'),
    });
    expectSelected(
      screen.getByRole('radio', {
        name: i18n.t('preferences.spendingPerspectives.PURCHASE_DATE'),
      }),
      true,
    );
    expectSelected(nextMonth, false);

    fireEvent.click(nextMonth);

    expect(await screen.findByText('Preferências salvas')).toBeInTheDocument();
    expect(requestBody(sent('PATCH /preferences')[0])).toEqual({
      defaultMonth: 'NEXT',
    });
    await waitFor(() => {
      expectSelected(nextMonth, true);
    });
  });

  it('saves the available balance mode', async () => {
    const { sent } = renderSettings({
      'PATCH /preferences': envelope(
        {
          ...defaults,
          availableBalanceMode: 'MONTHLY',
          availableBalanceModeLabel: 'Mês isolado',
        },
        'Preferências salvas',
      ),
    });

    const monthly = await screen.findByRole('radio', {
      name: i18n.t('preferences.availableBalanceModes.MONTHLY'),
    });
    expectSelected(
      screen.getByRole('radio', {
        name: i18n.t('preferences.availableBalanceModes.CUMULATIVE'),
      }),
      true,
    );

    fireEvent.click(monthly);

    expect(await screen.findByText('Preferências salvas')).toBeInTheDocument();
    expect(requestBody(sent('PATCH /preferences')[0])).toEqual({
      availableBalanceMode: 'MONTHLY',
    });
    await waitFor(() => {
      expectSelected(monthly, true);
    });
  });

  it('saves the default state of one dashboard card with the whole list', async () => {
    const { sent } = renderSettings({
      'GET /preferences': envelope({
        ...defaults,
        collapsedDashboardCards: ['ACCOUNT_BALANCES'],
      }),
      'PATCH /preferences': envelope(
        {
          ...defaults,
          collapsedDashboardCards: ['BUDGET', 'ACCOUNT_BALANCES'],
        },
        'Preferências salvas',
      ),
    });

    const cardState = (card: DashboardCard) =>
      screen.findByRole('radiogroup', {
        name: i18n.t(dashboardCardTitles[card]),
      });
    const option = (group: HTMLElement, state: 'visible' | 'hidden') =>
      within(group).getByRole('radio', {
        name: i18n.t(`preferences.dashboardCardStates.${state}`),
      });

    for (const card of dashboardCardSchema.options) {
      expect(await cardState(card)).toBeInTheDocument();
    }
    const accounts = await cardState('ACCOUNT_BALANCES');
    expectSelected(option(accounts, 'hidden'), true);
    expectSelected(option(accounts, 'visible'), false);
    const budget = await cardState('BUDGET');
    expectSelected(option(budget, 'visible'), true);

    fireEvent.click(option(budget, 'hidden'));

    expect(await screen.findByText('Preferências salvas')).toBeInTheDocument();
    expect(requestBody(sent('PATCH /preferences')[0])).toEqual({
      collapsedDashboardCards: ['BUDGET', 'ACCOUNT_BALANCES'],
    });
    await waitFor(() => {
      expectSelected(option(budget, 'hidden'), true);
    });
    expectSelected(option(accounts, 'hidden'), true);
  });

  it('sorts transaction categories on the server', async () => {
    const { router, sent } = renderSettings(
      {},
      `${AppRoutes.FINANCIAL_SETTINGS}?page=2&kind=INCOME`,
    );
    await findRow(food.uuid);

    await expectHeaderSortCycle(
      columnHeader(i18n.t('transactionCategories.fields.scope')),
      () => sent('GET /transaction-categories').at(-1)?.params,
      'scope',
    );
    expect(sent('GET /transaction-categories').at(-1)?.params).toEqual({
      page: 1,
      limit: 20,
      kind: 'INCOME',
      status: 'ACTIVE',
    });
    expect(router.state.location.search).toBe('?kind=INCOME');
    expectSortableHeaders([
      i18n.t('transactionCategories.fields.name'),
      i18n.t('transactionCategories.fields.status'),
    ]);
  });

  it('places the dashboard card options side by side on a wide screen', async () => {
    renderSettings();

    const columns = await findDashboardCardColumns();

    expect(columns).toHaveLength(dashboardCardSchema.options.length);
    columns.forEach((column, index) => {
      expect(column).toHaveClass('ant-col-md-12');
      expect(column.style.paddingInline).toBe('24px');
      expect(column.style.borderInlineStart !== '').toBe(index % 2 === 1);
    });
  });

  describe('on a narrow screen', () => {
    beforeEach(() => {
      vi.spyOn(window, 'matchMedia').mockImplementation(createMatchMedia(375));
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('stacks the dashboard card options in one full-width column', async () => {
      renderSettings();

      const columns = await findDashboardCardColumns();

      for (const column of columns) {
        expect(column).toHaveClass('ant-col-xs-24');
        expect(column.style.paddingInline).toBe('');
        expect(column.style.borderInlineStart).toBe('');
      }
    });
  });

  it('lists expense categories by default and keeps global ones read-only', async () => {
    const { sent } = renderSettings();

    const globalRow = await findRow(food.uuid);
    const personalRow = await findRow(pets.uuid);
    expect(sent('GET /transaction-categories')[0].params).toEqual({
      page: 1,
      limit: 20,
      kind: 'EXPENSE',
      status: 'ACTIVE',
    });
    expect(within(globalRow).queryByRole('switch')).not.toBeInTheDocument();
    expect(within(globalRow).queryByRole('button')).not.toBeInTheDocument();
    expect(
      within(personalRow).getByRole('button', {
        name: i18n.t('transactionCategories.actions.edit', { name: pets.name }),
      }),
    ).toBeInTheDocument();

    fireEvent.mouseDown(
      within(screen.getByRole('search')).getByLabelText(
        i18n.t('transactionCategories.fields.kind'),
      ),
    );
    fireEvent.click(
      await screen.findByTitle(i18n.t('transactionCategories.kinds.INCOME')),
    );

    await waitFor(() => {
      expect(sent('GET /transaction-categories').at(-1)?.params).toEqual({
        page: 1,
        limit: 20,
        kind: 'INCOME',
        status: 'ACTIVE',
      });
    });
  });

  it('creates a personal category of the selected kind with a default color', async () => {
    const { sent } = renderSettings({
      'POST /transaction-categories': envelope(pets, 'Categoria criada'),
    });

    await findRow(food.uuid);
    fireEvent.click(
      screen.getByRole('button', {
        name: new RegExp(i18n.t('transactionCategories.create.title')),
      }),
    );
    const dialog = await findDialog(
      i18n.t('transactionCategories.create.title'),
    );
    expect(within(dialog).getByText('#1677FF')).toBeInTheDocument();
    fireEvent.change(
      within(dialog).getByLabelText(
        i18n.t('transactionCategories.fields.name'),
      ),
      { target: { value: 'Pets' } },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: i18n.t('common.save') }),
    );

    expect(await screen.findByText('Categoria criada')).toBeInTheDocument();
    expect(requestBody(sent('POST /transaction-categories')[0])).toEqual({
      name: 'Pets',
      kind: 'EXPENSE',
      color: '#1677FF',
    });
  });

  it('saves the picked color as a hex code', async () => {
    const { sent } = renderSettings({
      [`PATCH /transaction-categories/${pets.uuid}`]: envelope(
        { ...pets, color: '#1677FF' },
        'Categoria atualizada',
      ),
    });

    const row = await findRow(pets.uuid);
    fireEvent.click(
      within(row).getByRole('button', {
        name: i18n.t('transactionCategories.actions.edit', { name: pets.name }),
      }),
    );
    const dialog = await findDialog(i18n.t('transactionCategories.edit.title'));
    const trigger = dialog.querySelector<HTMLElement>(
      '.ant-color-picker-trigger',
    );

    if (!trigger) {
      throw new Error('Color picker not found');
    }

    fireEvent.click(trigger);
    const hexInput = await waitFor(() => {
      const input = document.querySelector<HTMLInputElement>(
        '.ant-color-picker-hex-input input',
      );

      if (!input) {
        throw new Error('Hex input not found');
      }

      return input;
    });
    fireEvent.change(hexInput, { target: { value: '1677ff' } });
    fireEvent.click(
      within(dialog).getByRole('button', { name: i18n.t('common.save') }),
    );

    expect(await screen.findByText('Categoria atualizada')).toBeInTheDocument();
    expect(
      requestBody(sent(`PATCH /transaction-categories/${pets.uuid}`)[0]),
    ).toEqual({
      name: pets.name,
      color: '#1677FF',
    });
  });

  it('deactivates a personal category', async () => {
    const { sent } = renderSettings({
      [`PUT /transaction-categories/${pets.uuid}/status`]: envelope(
        { ...pets, status: 'INACTIVE', statusLabel: 'Inativo' },
        'Categoria inativada',
      ),
    });

    const row = await findRow(pets.uuid);
    fireEvent.click(
      within(row).getByRole('switch', {
        name: i18n.t('transactionCategories.actions.toggleStatus', {
          name: pets.name,
        }),
      }),
    );

    expect(await screen.findByText('Categoria inativada')).toBeInTheDocument();
    expect(
      requestBody(sent(`PUT /transaction-categories/${pets.uuid}/status`)[0]),
    ).toEqual({ status: 'INACTIVE' });
  });

  it('deletes a personal category after confirmation', async () => {
    const { sent } = renderSettings({
      [`DELETE /transaction-categories/${pets.uuid}`]: envelope(
        null,
        'Categoria excluída',
      ),
    });

    const globalRow = await findRow(food.uuid);
    expect(
      within(globalRow).queryByRole('button', {
        name: i18n.t('transactionCategories.actions.delete', {
          name: food.name,
        }),
      }),
    ).not.toBeInTheDocument();

    const row = await findRow(pets.uuid);
    fireEvent.click(
      within(row).getByRole('button', {
        name: i18n.t('transactionCategories.actions.delete', {
          name: pets.name,
        }),
      }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: i18n.t('common.delete') }),
    );

    expect(await screen.findByText('Categoria excluída')).toBeInTheDocument();
    expect(sent(`DELETE /transaction-categories/${pets.uuid}`)).toHaveLength(1);
  });
});
