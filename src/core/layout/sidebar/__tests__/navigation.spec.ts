import { HomeOutlined } from '@ant-design/icons';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/core/router/app-routes';
import type { Ability } from '@/modules/authorization/domain/ability.schema';
import { financialAbilitiesWithout } from '@/test/financial-abilities';
import {
  type NavigationItem,
  type NavigationSection,
  navigationSections,
  visibleNavigationItems,
  visibleNavigationSections,
} from '../navigation';

const items: NavigationItem[] = [
  { path: '/', labelKey: 'navigation.dashboard', icon: HomeOutlined },
  {
    path: '/users',
    labelKey: 'navigation.dashboard',
    icon: HomeOutlined,
    ability: { action: 'READ', subject: 'USER' },
  },
];

describe('visibleNavigationItems', () => {
  it('keeps items without an ability and items the user is granted', () => {
    expect(
      visibleNavigationItems(items, [{ action: 'READ', subject: 'USER' }]).map(
        ({ path }) => path,
      ),
    ).toEqual(['/', '/users']);
  });

  it('hides items whose ability the user lacks', () => {
    expect(
      visibleNavigationItems(items, [{ action: 'READ', subject: 'ROLE' }]).map(
        ({ path }) => path,
      ),
    ).toEqual(['/']);
  });
});

describe('visibleNavigationSections', () => {
  const sections: NavigationSection[] = [
    { labelKey: 'navigationSections.cashFlow', items: [items[0]] },
    { labelKey: 'navigationSections.administration', items: [items[1]] },
  ];

  it('keeps sections with at least one visible item', () => {
    expect(
      visibleNavigationSections(sections, [
        { action: 'READ', subject: 'USER' },
      ]).map(({ labelKey, items }) => [labelKey, items.length]),
    ).toEqual([
      ['navigationSections.cashFlow', 1],
      ['navigationSections.administration', 1],
    ]);
  });

  it('hides sections whose items are all hidden', () => {
    expect(
      visibleNavigationSections(sections, []).map(({ labelKey }) => labelKey),
    ).toEqual(['navigationSections.cashFlow']);
  });
});

describe('navigationSections', () => {
  it('groups pages into task-oriented sections', () => {
    expect(
      navigationSections.map(({ labelKey, items }) => [
        labelKey,
        items.map(({ path }) => path),
      ]),
    ).toEqual([
      ['navigationSections.general', [AppRoutes.HOME, AppRoutes.DASHBOARD]],
      [
        'navigationSections.cashFlow',
        [
          AppRoutes.TRANSACTIONS,
          AppRoutes.RECURRENCES,
          AppRoutes.BUDGETS,
          AppRoutes.SIMULATOR,
        ],
      ],
      [
        'navigationSections.accountsAndCards',
        [
          AppRoutes.ACCOUNTS,
          AppRoutes.CREDIT_CARDS,
          AppRoutes.CREDIT_CARD_PURCHASES,
        ],
      ],
      ['navigationSections.investments', [AppRoutes.INVESTMENTS]],
      ['navigationSections.settings', [AppRoutes.FINANCIAL_SETTINGS]],
      ['navigationSections.administration', [AppRoutes.USERS, AppRoutes.ROLES]],
    ]);
  });

  it('shows financial pages only with READ on their subject', () => {
    const visiblePaths = (abilities: Ability[]) =>
      visibleNavigationSections(navigationSections, abilities).flatMap(
        ({ items }) => items.map(({ path }) => path),
      );

    expect(visiblePaths([])).toEqual([
      AppRoutes.HOME,
      AppRoutes.FINANCIAL_SETTINGS,
    ]);
    expect(visiblePaths(financialAbilitiesWithout('CREDIT_CARD'))).toEqual([
      AppRoutes.HOME,
      AppRoutes.DASHBOARD,
      AppRoutes.TRANSACTIONS,
      AppRoutes.RECURRENCES,
      AppRoutes.BUDGETS,
      AppRoutes.SIMULATOR,
      AppRoutes.ACCOUNTS,
      AppRoutes.INVESTMENTS,
      AppRoutes.FINANCIAL_SETTINGS,
    ]);
    expect(
      visiblePaths([
        { action: 'READ', subject: 'CREDIT_CARD' },
        { action: 'CREATE', subject: 'TRANSACTION' },
      ]),
    ).toEqual([
      AppRoutes.HOME,
      AppRoutes.CREDIT_CARDS,
      AppRoutes.CREDIT_CARD_PURCHASES,
      AppRoutes.FINANCIAL_SETTINGS,
    ]);
  });
});
