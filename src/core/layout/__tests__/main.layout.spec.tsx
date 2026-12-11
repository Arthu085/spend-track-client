import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appVersion } from '@/core/config/app-version';
import { env } from '@/core/config/env.config';
import { httpClient } from '@/core/http/http-client';
import i18n from '@/core/i18n/i18n.config';
import { LANGUAGE_STORAGE_KEY } from '@/core/i18n/language-preference';
import { AppRoutes } from '@/core/router/app-routes';
import { setThemeMode } from '@/core/theme/use-theme-mode';
import type { UserDetail } from '@/modules/users/domain/user.schema';
import { dashboardRoutes } from '@/test/dashboard-fixture';
import { csrfResponse, requestKey, stubHttpRoutes } from '@/test/http-stub';
import { createMatchMedia } from '@/test/match-media';
import { renderRoute } from '@/test/render-route';
import { SIDEBAR_COLLAPSED_STORAGE_KEY } from '../sidebar/use-sidebar-collapsed';
import { financialAbilities } from '@/test/financial-abilities';

const user: UserDetail = {
  uuid: '6f1c2a54-2d0e-4a4b-9a43-2f1f1d7c9b10',
  name: 'Ada Lovelace',
  status: 'ACTIVE',
  statusLabel: 'Active',
  roles: [],
  email: 'ada@example.com',
  emailConfirmedAt: '2026-01-01T00:00:00.000Z',
  creatorName: null,
  updaterName: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const envelope = (data: unknown) => ({ status: 200, data: { data, meta: {} } });

const signedInRoutes = {
  ...dashboardRoutes,
  'GET /users/me': envelope(user),
  'GET /users/me/abilities': envelope([
    { action: 'READ', subject: 'USER' },
    ...financialAbilities,
  ]),
  'GET /users/me/change-requests': envelope([]),
};

const sidebarToggle = () =>
  screen.findByRole('button', { name: i18n.t('layout.toggleSidebar') });

const titleLink = () => screen.getByRole('link', { name: env.appName });

const navigationLink = (name: string) =>
  within(
    screen.getByRole('navigation', { name: i18n.t('layout.navigation') }),
  ).findByRole('link', { name });

const sectionButton = (name: string) =>
  within(
    screen.getByRole('navigation', { name: i18n.t('layout.navigation') }),
  ).findByRole('menuitem', { name });

const sidebarButtons = async () =>
  within(await screen.findByRole('complementary')).getAllByRole('button');

const stubSmallScreen = () => {
  vi.spyOn(window, 'matchMedia').mockImplementation(createMatchMedia(375));
};

afterEach(async () => {
  vi.restoreAllMocks();
  localStorage.clear();
  await i18n.changeLanguage('pt-BR');
});

describe('MainLayout', () => {
  it('renders the navigation, the signed-in user, and the page', async () => {
    const requests = stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const navigation = await screen.findByRole('navigation', {
      name: i18n.t('layout.navigation'),
    });
    expect(
      await within(navigation).findByRole('link', {
        name: i18n.t('navigation.dashboard'),
      }),
    ).toHaveAttribute('href', AppRoutes.DASHBOARD);
    const administration = await sectionButton(
      i18n.t('navigationSections.administration'),
    );
    expect(administration).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(navigation).queryByRole('link', {
        name: i18n.t('navigation.users'),
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(administration);

    expect(administration).toHaveAttribute('aria-expanded', 'true');
    expect(
      await within(navigation).findByRole('link', {
        name: i18n.t('navigation.users'),
      }),
    ).toHaveAttribute('href', AppRoutes.USERS);
    expect(
      await screen.findByText(
        i18n.t('dashboard.greeting', { name: user.name }),
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(user.name)).toBeInTheDocument();
    await waitFor(() => {
      expect(requests.map(requestKey)).toContain('GET /users/me/abilities');
    });
  });

  it('opens the section of the current page', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.USERS);

    await sidebarToggle();
    expect(
      await sectionButton(i18n.t('navigationSections.administration')),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(await navigationLink(i18n.t('navigation.users'))).toHaveAttribute(
      'href',
      AppRoutes.USERS,
    );
  });

  it('expands and collapses every section at once', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.HOME);

    await sidebarToggle();
    const general = await sectionButton(i18n.t('navigationSections.general'));
    const administration = await sectionButton(
      i18n.t('navigationSections.administration'),
    );
    expect(general).toHaveAttribute('aria-expanded', 'true');
    expect(administration).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(
      screen.getByRole('button', { name: i18n.t('layout.expandAllSections') }),
    );

    expect(general).toHaveAttribute('aria-expanded', 'true');
    expect(administration).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(
      screen.getByRole('button', {
        name: i18n.t('layout.collapseAllSections'),
      }),
    );

    expect(general).toHaveAttribute('aria-expanded', 'false');
    expect(administration).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.getByRole('button', { name: i18n.t('layout.expandAllSections') }),
    ).toBeInTheDocument();
  });

  it('hides the sections toggle when the sidebar is collapsed', async () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, 'true');
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.HOME);

    await sidebarToggle();
    expect(
      screen.queryByRole('button', {
        name: i18n.t('layout.expandAllSections'),
      }),
    ).not.toBeInTheDocument();
  });

  it('shows the application version at the bottom of the expanded sidebar', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.HOME);

    const version = i18n.t('layout.version', { version: appVersion });
    const toggle = await sidebarToggle();
    expect(
      within(screen.getByRole('complementary')).getByText(version),
    ).toBeInTheDocument();

    fireEvent.click(toggle);

    expect(screen.queryByText(version)).not.toBeInTheDocument();
  });

  it('shows the full page name when hovering an expanded sidebar link', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const toggle = await sidebarToggle();
    await navigationLink(i18n.t('navigation.dashboard'));
    fireEvent.click(await sectionButton(i18n.t('navigationSections.settings')));
    const label = i18n.t('navigation.financialSettings');
    expect(await navigationLink(label)).toHaveAttribute('title', label);

    fireEvent.click(toggle);

    expect(await navigationLink(label)).not.toHaveAttribute('title');
  });

  it('switches the language, remembers the choice, and refetches localized data', async () => {
    const requests = stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const switcher = await screen.findByRole('combobox', {
      name: i18n.t('language.label'),
    });
    await waitFor(() => {
      expect(requests.map(requestKey)).toContain('GET /users/me/abilities');
    });
    const requestsBeforeSwitch = requests.length;

    fireEvent.mouseDown(switcher);
    fireEvent.click(await screen.findByTitle('English'));

    await waitFor(() => {
      expect(i18n.language).toBe('en');
    });
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    await waitFor(() => {
      expect(requests.slice(requestsBeforeSwitch).map(requestKey)).toEqual(
        expect.arrayContaining(['GET /users/me', 'GET /users/me/abilities']),
      );
    });
  });

  it('switches the theme from the sidebar', async () => {
    act(() => setThemeMode('light'));
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const sider = await screen.findByRole('complementary');
    fireEvent.click(
      within(sider).getByRole('button', {
        name: i18n.t('theme.switchToDark'),
      }),
    );
    expect(localStorage.getItem('theme-mode')).toBe('dark');

    fireEvent.click(
      within(sider).getByRole('button', {
        name: i18n.t('theme.switchToLight'),
      }),
    );
    expect(localStorage.getItem('theme-mode')).toBe('light');
  });

  it('signs out from the bottom of the sidebar', async () => {
    const requests = stubHttpRoutes(httpClient, {
      ...signedInRoutes,
      'GET /auth/csrf': csrfResponse('token'),
      'POST /auth/logout': envelope(null),
    });

    renderRoute(AppRoutes.DASHBOARD);

    const logoutButton = (await sidebarButtons()).at(-1);
    expect(logoutButton).toHaveAccessibleName(i18n.t('auth.logout'));
    expect(logoutButton).toHaveTextContent(i18n.t('auth.logout'));

    fireEvent.click(logoutButton!);

    expect(
      await screen.findByRole('heading', { name: i18n.t('auth.login.title') }),
    ).toBeInTheDocument();
    expect(requests.map(requestKey)).toContain('POST /auth/logout');
  });

  it('names the sidebar logout button when the sidebar is collapsed', async () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, 'true');
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const logoutButton = (await sidebarButtons()).at(-1);
    expect(logoutButton).toHaveAccessibleName(i18n.t('auth.logout'));
    expect(logoutButton).not.toHaveTextContent(i18n.t('auth.logout'));
  });

  it('links the sidebar title to the home page', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.USERS);

    await sidebarToggle();
    expect(titleLink()).toHaveAttribute('href', AppRoutes.DASHBOARD);
    expect(
      within(titleLink()).getByRole('img', { name: env.appName }),
    ).toHaveAttribute('src', '/logo.svg');
  });

  it('opens the sidebar by default and remembers when it is collapsed', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const toggle = await sidebarToggle();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)).toBe('true');
    expect(titleLink()).toHaveAttribute('href', AppRoutes.DASHBOARD);
    expect(
      within(titleLink()).getByRole('img', { name: env.appName }),
    ).toHaveAttribute('src', '/logo-icon.svg');
    expect(
      screen.queryByText(i18n.t('navigationSections.cashFlow')),
    ).not.toBeInTheDocument();
    const navigation = screen.getByRole('navigation', {
      name: i18n.t('layout.navigation'),
    });
    expect(within(navigation).getAllByRole('separator')).toHaveLength(5);

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)).toBe('false');
  });

  it('starts collapsed when the user collapsed it before', async () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, 'true');
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    expect(await sidebarToggle()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the navigation in a drawer on small screens', async () => {
    stubSmallScreen();
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const toggle = await sidebarToggle();
    expect(document.querySelector('.ant-layout-sider')).toBeNull();
    expect(
      screen.queryByRole('navigation', { name: i18n.t('layout.navigation') }),
    ).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const drawer = await screen.findByRole('dialog', {
      name: i18n.t('layout.navigation'),
    });
    expect(toggle).toHaveAttribute('aria-controls', drawer.id);
    expect(
      within(titleLink()).getByRole('img', { name: env.appName }),
    ).toHaveAttribute('src', '/logo.svg');
    expect(
      within(drawer).getByRole('button', {
        name: i18n.t('theme.switchToDark'),
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      await sectionButton(i18n.t('navigationSections.administration')),
    );
    const usersLink = await navigationLink(i18n.t('navigation.users'));

    fireEvent.click(usersLink);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY)).toBeNull();
  });

  it('closes the navigation drawer with the Escape key', async () => {
    stubSmallScreen();
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const toggle = await sidebarToggle();
    fireEvent.click(toggle);
    const drawer = await screen.findByRole('dialog', {
      name: i18n.t('layout.navigation'),
    });

    fireEvent.keyDown(drawer, { key: 'Escape' });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the collapsible sidebar on large screens', async () => {
    stubHttpRoutes(httpClient, signedInRoutes);

    renderRoute(AppRoutes.DASHBOARD);

    const toggle = await sidebarToggle();
    const sider = document.querySelector('.ant-layout-sider');
    expect(sider).not.toBeNull();
    expect(toggle).toHaveAttribute('aria-controls', sider?.id);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
