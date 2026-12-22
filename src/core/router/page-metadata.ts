import {
  CreditCardOutlined,
  DashboardOutlined,
  ExperimentOutlined,
  FundOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  ShoppingOutlined,
  SyncOutlined,
  TeamOutlined,
  TransactionOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import type { ParseKeys } from 'i18next';
import type { ComponentType } from 'react';
import type { Ability } from '@/modules/authorization/domain/ability.schema';
import { AppRoutes } from './app-routes';

export interface PageMetadata {
  path: string;
  labelKey: ParseKeys;
  icon: ComponentType;
  ability?: Ability;
}

export const dashboardPage = {
  path: AppRoutes.DASHBOARD,
  labelKey: 'navigation.dashboard',
  icon: DashboardOutlined,
  ability: { action: 'READ', subject: 'DASHBOARD' },
} satisfies PageMetadata;

export const transactionsPage = {
  path: AppRoutes.TRANSACTIONS,
  labelKey: 'navigation.transactions',
  icon: TransactionOutlined,
  ability: { action: 'READ', subject: 'TRANSACTION' },
} satisfies PageMetadata;

export const recurrencesPage = {
  path: AppRoutes.RECURRENCES,
  labelKey: 'navigation.recurrences',
  icon: SyncOutlined,
  ability: { action: 'READ', subject: 'RECURRENCE' },
} satisfies PageMetadata;

export const budgetsPage = {
  path: AppRoutes.BUDGETS,
  labelKey: 'navigation.budgets',
  icon: FundOutlined,
  ability: { action: 'READ', subject: 'BUDGET' },
} satisfies PageMetadata;

export const simulatorPage = {
  path: AppRoutes.SIMULATOR,
  labelKey: 'navigation.simulator',
  icon: ExperimentOutlined,
  ability: { action: 'READ', subject: 'DASHBOARD' },
} satisfies PageMetadata;

export const investmentsPage = {
  path: AppRoutes.INVESTMENTS,
  labelKey: 'navigation.investments',
  icon: RiseOutlined,
  ability: { action: 'READ', subject: 'INVESTMENT' },
} satisfies PageMetadata;

export const accountsPage = {
  path: AppRoutes.ACCOUNTS,
  labelKey: 'navigation.accounts',
  icon: WalletOutlined,
  ability: { action: 'READ', subject: 'ACCOUNT' },
} satisfies PageMetadata;

export const creditCardsPage = {
  path: AppRoutes.CREDIT_CARDS,
  labelKey: 'navigation.creditCards',
  icon: CreditCardOutlined,
  ability: { action: 'READ', subject: 'CREDIT_CARD' },
} satisfies PageMetadata;

export const creditCardPurchasesPage = {
  path: AppRoutes.CREDIT_CARD_PURCHASES,
  labelKey: 'navigation.creditCardPurchases',
  icon: ShoppingOutlined,
  ability: { action: 'READ', subject: 'CREDIT_CARD' },
} satisfies PageMetadata;

export const financialSettingsPage = {
  path: AppRoutes.FINANCIAL_SETTINGS,
  labelKey: 'navigation.financialSettings',
  icon: SettingOutlined,
} satisfies PageMetadata;

export const usersPage = {
  path: AppRoutes.USERS,
  labelKey: 'navigation.users',
  icon: TeamOutlined,
  ability: { action: 'READ', subject: 'USER' },
} satisfies PageMetadata;

export const rolesPage = {
  path: AppRoutes.ROLES,
  labelKey: 'navigation.roles',
  icon: SafetyCertificateOutlined,
  ability: { action: 'READ', subject: 'ROLE' },
} satisfies PageMetadata;
