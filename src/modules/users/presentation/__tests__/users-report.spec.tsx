import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { InternalAxiosRequestConfig } from 'axios';
import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { httpClient } from '@/core/http/http-client';
import i18n from '@/core/i18n/i18n.config';
import { AppRoutes } from '@/core/router/app-routes';
import type { Ability } from '@/modules/authorization/domain/ability.schema';
import { dateInputFormat } from '@/shared/date/date-only';
import { findDialog } from '@/test/find-dialog';
import {
  requestKey,
  type StubResponse,
  stubHttpRoutes,
} from '@/test/http-stub';
import { PDF_URL, stubPdfTab } from '@/test/pdf-tab';
import { renderRoute } from '@/test/render-route';
import type { UserDetail, UserListItem } from '../../domain/user.schema';
import type { UsersReportParams } from '../../domain/users-report';

const REPORT_ROUTE = 'GET /users/reports/list';

const ada: UserListItem = {
  uuid: '6f1c2a54-2d0e-4a4b-9a43-2f1f1d7c9b10',
  name: 'Ada Lovelace',
  status: 'ACTIVE',
  statusLabel: 'Ativo',
  roles: [],
  emailConfirmedAt: '2026-01-01T00:00:00.000Z',
};
const grace: UserListItem = {
  ...ada,
  uuid: '9b2d3c4e-1f0a-4b5c-8d7e-6f5a4b3c2d1e',
  name: 'Grace Hopper',
  status: 'INACTIVE',
  statusLabel: 'Inativo',
};
const sessionUser: UserDetail = {
  ...ada,
  email: 'ada@example.com',
  creatorName: null,
  updaterName: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const readUsers: Ability = { action: 'READ', subject: 'USER' };
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const envelope = (data: unknown): StubResponse => ({
  status: 200,
  data: { data, meta: {} },
});

const pdfResponse: StubResponse = {
  status: 200,
  data: new Blob(['%PDF-'], { type: 'application/pdf' }),
};

const listUsers = ({ params }: InternalAxiosRequestConfig): StubResponse => {
  const { includeInactive } = params as { includeInactive?: boolean };
  const users = includeInactive ? [ada, grace] : [ada];

  return {
    status: 200,
    data: { data: users, meta: { total: users.length, page: 1, limit: 50 } },
  };
};

const openReportModal = async (report: StubResponse = pdfResponse) => {
  const requests = stubHttpRoutes(httpClient, {
    'GET /users/me': envelope(sessionUser),
    'GET /users/me/abilities': envelope([readUsers]),
    'GET /users/me/change-requests': envelope([]),
    'GET /users': listUsers,
    [REPORT_ROUTE]: report,
  });

  renderRoute(AppRoutes.USERS);
  fireEvent.click(
    await screen.findByRole('button', {
      name: new RegExp(i18n.t('users.report.print')),
    }),
  );

  const dialog = await findDialog(i18n.t('users.report.title'));
  const reportRequests = () =>
    requests.filter((request) => requestKey(request) === REPORT_ROUTE);

  return {
    dialog,
    reportRequests,
    submit: () =>
      fireEvent.click(
        within(dialog).getByRole('button', {
          name: i18n.t('users.report.submit'),
        }),
      ),
    toggleInactive: () =>
      fireEvent.click(
        within(dialog).getByLabelText(i18n.t('users.report.includeInactive')),
      ),
    sentParams: async () => {
      await waitFor(() => expect(reportRequests()).toHaveLength(1));

      return reportRequests()[0].params as UsersReportParams;
    },
  };
};

// jsdom never ends CSS transitions, so a closed modal stays in the document in its leave state.
const isClosing = (dialog: HTMLElement) => /-leave\b/.test(dialog.className);

const usersField = (dialog: HTMLElement) =>
  within(dialog).getByRole('combobox');

const findOption = (name: string) =>
  waitFor(() => {
    const option = [
      ...document.querySelectorAll<HTMLElement>(
        '.ant-select-item-option-content',
      ),
    ].find(({ textContent }) => textContent === name);

    if (!option) {
      throw new Error(`No option "${name}"`);
    }

    return option;
  });

const selectUser = async (dialog: HTMLElement, name: string) => {
  fireEvent.mouseDown(usersField(dialog));
  fireEvent.click(await findOption(name));
};

const selectedUsers = (dialog: HTMLElement) =>
  [...dialog.querySelectorAll('.ant-select-selection-item-content')].map(
    ({ textContent }) => textContent,
  );

describe('users report', () => {
  it('offers printing to a user who can read but not create users', async () => {
    await openReportModal();

    expect(
      screen.queryByRole('button', {
        name: new RegExp(i18n.t('users.create.title')),
      }),
    ).not.toBeInTheDocument();
  });

  it('opens the report of every active user in a tab, in portrait, and keeps the modal open', async () => {
    const { open } = stubPdfTab();
    const { dialog, submit, sentParams } = await openReportModal();

    submit();

    expect(await sentParams()).toEqual({
      includeInactive: false,
      orientation: 'PORTRAIT',
      timeZone,
    });
    await waitFor(() => {
      expect(open).toHaveBeenCalledExactlyOnceWith(PDF_URL, '_blank');
    });
    await waitFor(() => {
      expect(
        within(dialog).getByLabelText(i18n.t('users.report.includeInactive')),
      ).toBeEnabled();
    });
    expect(isClosing(dialog)).toBe(false);
  });

  it('sends the orientation and every filter, with the user uuids as repeated keys', async () => {
    stubPdfTab();
    const { dialog, reportRequests, submit, toggleInactive, sentParams } =
      await openReportModal();
    const [start, end] = within(dialog).getAllByRole('textbox');

    for (const [input, date] of [
      [start, '2026-11-01'],
      [end, '2026-11-30'],
    ] as const) {
      fireEvent.mouseDown(input);
      fireEvent.click(input);
      fireEvent.change(input, {
        target: { value: dayjs(date).format(dateInputFormat(i18n.language)) },
      });
      // A default action left in place would submit the form before the period is complete.
      expect(
        fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 }),
      ).toBe(false);
    }

    toggleInactive();
    await selectUser(dialog, ada.name);
    await selectUser(dialog, grace.name);
    fireEvent.click(
      within(dialog).getByLabelText(
        i18n.t('users.report.orientations.LANDSCAPE'),
      ),
    );
    submit();

    expect(await sentParams()).toEqual({
      createdFrom: '2026-11-01',
      createdTo: '2026-11-30',
      userUuids: [ada.uuid, grace.uuid],
      includeInactive: true,
      orientation: 'LANDSCAPE',
      timeZone,
    });
    expect(httpClient.getUri(reportRequests()[0])).toContain(
      `userUuids=${ada.uuid}&userUuids=${grace.uuid}`,
    );
  });

  it('lists inactive users only while they are included and removes the selected ones after', async () => {
    const { dialog, toggleInactive } = await openReportModal();

    fireEvent.mouseDown(usersField(dialog));
    await findOption(ada.name);
    expect(screen.queryByTitle(grace.name)).not.toBeInTheDocument();

    toggleInactive();
    await selectUser(dialog, ada.name);
    await selectUser(dialog, grace.name);
    expect(selectedUsers(dialog)).toEqual([ada.name, grace.name]);

    toggleInactive();
    await waitFor(() => expect(selectedUsers(dialog)).toEqual([ada.name]));
  });

  it('opens no tab, shows the API message, and keeps the modal and its values when the report fails', async () => {
    const { open } = stubPdfTab();
    const { dialog, submit, toggleInactive } = await openReportModal({
      status: 422,
      data: new Blob([JSON.stringify({ message: 'Nenhum usuário' })]),
    });

    toggleInactive();
    submit();

    expect(
      within(await findDialog(i18n.t('feedback.error'))).getByText(
        'Nenhum usuário',
      ),
    ).toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();
    expect(isClosing(dialog)).toBe(false);
    expect(
      within(dialog).getByLabelText(i18n.t('users.report.includeInactive')),
    ).toBeChecked();
  });

  it('downloads the report with a readable name when the pop-up is blocked', async () => {
    const { downloads } = stubPdfTab({ blocked: true });
    const { submit } = await openReportModal();

    submit();

    await waitFor(() => {
      expect(downloads).toEqual([
        { href: PDF_URL, fileName: `${i18n.t('users.report.title')}.pdf` },
      ]);
    });
  });
});
