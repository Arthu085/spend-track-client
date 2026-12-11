import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { httpClient } from '@/core/http/http-client';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes } from '@/core/router/app-routes';
import type { UserDetail } from '@/modules/users/domain/user.schema';
import { findDialog } from '@/test/find-dialog';
import {
  csrfResponse,
  requestKey,
  type StubResponse,
  stubHttpRoutes,
} from '@/test/http-stub';
import { PDF_URL, stubPdfTab } from '@/test/pdf-tab';
import { buildPreferences } from '@/test/preferences-fixture';
import { renderRoute } from '@/test/render-route';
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

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const envelope = (data: unknown): StubResponse => ({
  status: 200,
  data: { data, meta: {} },
});

const emptyPage: StubResponse = {
  status: 200,
  data: { data: [], meta: { total: 0, page: 1, limit: 20 } },
};

const pdfResponse: StubResponse = {
  status: 200,
  data: new Blob(['%PDF-'], { type: 'application/pdf' }),
};

const REPORTS = [
  {
    page: `${AppRoutes.TRANSACTIONS}?year=2026&month=10&type=EXPENSE&state=PLANNED`,
    route: 'GET /transactions/reports/list',
    title: 'transactions.report.title' as const,
    params: {
      from: '2026-10-01',
      to: '2026-10-31',
      type: 'EXPENSE',
      state: 'PLANNED',
    },
  },
  {
    page: `${AppRoutes.CREDIT_CARD_PURCHASES}?year=2026&month=2`,
    route: 'GET /credit-cards/reports/purchases',
    title: 'creditCards.purchases.report.title' as const,
    params: { from: '2026-02-01', to: '2026-02-28' },
  },
  {
    page: AppRoutes.RECURRENCES,
    route: 'GET /recurrences/reports/list',
    title: 'recurrences.report.title' as const,
    params: { state: 'ACTIVE' },
  },
  {
    page: AppRoutes.ACCOUNTS,
    route: 'GET /accounts/reports/list',
    title: 'accounts.report.title' as const,
    params: { includeInactive: false },
  },
  {
    page: `${AppRoutes.CREDIT_CARDS}?status=INACTIVE`,
    route: 'GET /credit-cards/reports/list',
    title: 'creditCards.report.title' as const,
    params: { includeInactive: true },
  },
  {
    page: `${AppRoutes.INVESTMENTS}?type=GOAL`,
    route: 'GET /investments/reports/list',
    title: 'investments.report.title' as const,
    params: { type: 'GOAL', includeInactive: false },
  },
];

const openReport = async (page: string, route: string, dialogTitle: string) => {
  const requests = stubHttpRoutes(httpClient, {
    'GET /auth/csrf': csrfResponse('csrf-token'),
    'GET /users/me': envelope(sessionUser),
    'GET /users/me/abilities': envelope(financialAbilities),
    'GET /users/me/change-requests': envelope([]),
    'GET /preferences': envelope(buildPreferences()),
    'GET /accounts': emptyPage,
    'GET /transaction-categories': emptyPage,
    'GET /transactions': emptyPage,
    'GET /recurrences': emptyPage,
    'GET /credit-cards': emptyPage,
    'GET /credit-card-purchases': emptyPage,
    'GET /investments': emptyPage,
    [route]: pdfResponse,
  });

  renderRoute(page);
  fireEvent.click(
    await screen.findByRole('button', {
      name: new RegExp(i18n.t('reports.print')),
    }),
  );

  const dialog = await findDialog(dialogTitle);

  return {
    dialog,
    reportRequests: () =>
      requests.filter((request) => requestKey(request) === route),
  };
};

describe('financial reports', () => {
  it.each(REPORTS)(
    '$route starts from the filters and month of $page',
    async ({ page, route, title, params }) => {
      const { open } = stubPdfTab();
      const { dialog, reportRequests } = await openReport(
        page,
        route,
        i18n.t(title),
      );

      fireEvent.click(
        within(dialog).getByRole('button', {
          name: i18n.t('reports.submit'),
        }),
      );

      await waitFor(() => expect(reportRequests()).toHaveLength(1));
      expect(reportRequests()[0].params).toEqual({
        ...params,
        orientation: 'PORTRAIT',
        timeZone,
      });
      await waitFor(() => {
        expect(open).toHaveBeenCalledExactlyOnceWith(PDF_URL, '_blank');
      });
    },
  );

  it('sends the chosen orientation and options', async () => {
    stubPdfTab();
    const { dialog, reportRequests } = await openReport(
      `${AppRoutes.INVESTMENTS}?type=GOAL&status=INACTIVE`,
      'GET /investments/reports/list',
      i18n.t('investments.report.title'),
    );

    fireEvent.click(
      within(dialog).getByLabelText(
        i18n.t('investments.report.includeInactive'),
      ),
    );
    fireEvent.click(
      within(dialog).getByLabelText(i18n.t('reports.orientations.LANDSCAPE')),
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: i18n.t('reports.submit') }),
    );

    await waitFor(() => expect(reportRequests()).toHaveLength(1));
    expect(reportRequests()[0].params).toEqual({
      type: 'GOAL',
      includeInactive: false,
      orientation: 'LANDSCAPE',
      timeZone,
    });
  });
});
