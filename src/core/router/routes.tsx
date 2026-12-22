import type { RouteObject } from 'react-router';
import { NotFoundPage } from '@/core/pages/not-found.page';
import { RouteErrorPage } from '@/core/pages/route-error.page';
import { AbilityGuard } from '@/modules/authorization/presentation/guards/ability.guard';
import { AdminGuard } from '@/modules/authorization/presentation/guards/admin.guard';
import { AuthGuard } from '@/modules/auth/presentation/guards/auth.guard';
import { GuestGuard } from '@/modules/auth/presentation/guards/guest.guard';
import { AuthLayout } from '@/modules/auth/presentation/layouts/auth.layout';
import { AppRoutes } from './app-routes';

export const routes: RouteObject[] = [
  {
    ErrorBoundary: RouteErrorPage,
    children: [
      {
        Component: AuthGuard,
        children: [
          {
            lazy: async () => ({
              Component: (await import('@/core/layout/main.layout')).MainLayout,
            }),
            children: [
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'DASHBOARD' }}
                    redirectTo={AppRoutes.HOME}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.DASHBOARD,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/dashboard/presentation/pages/dashboard.page')
                      ).DashboardPage,
                    }),
                  },
                ],
              },
              {
                path: AppRoutes.HOME,
                lazy: async () => ({
                  Component: (
                    await import('@/modules/home/presentation/pages/home.page')
                  ).HomePage,
                }),
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'TRANSACTION' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.TRANSACTIONS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/transactions/presentation/pages/transactions.page')
                      ).TransactionsPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'RECURRENCE' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.RECURRENCES,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/recurrences/presentation/pages/recurrences.page')
                      ).RecurrencesPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'BUDGET' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.BUDGETS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/budgets/presentation/pages/budgets.page')
                      ).BudgetsPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'DASHBOARD' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.SIMULATOR,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/simulations/presentation/pages/simulator.page')
                      ).SimulatorPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'INVESTMENT' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.INVESTMENTS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/investments/presentation/pages/investments.page')
                      ).InvestmentsPage,
                    }),
                  },
                  {
                    path: AppRoutes.INVESTMENT_MOVEMENTS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/investments/presentation/pages/investment-movements.page')
                      ).InvestmentMovementsPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'ACCOUNT' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.ACCOUNTS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/accounts/presentation/pages/accounts.page')
                      ).AccountsPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard
                    ability={{ action: 'READ', subject: 'CREDIT_CARD' }}
                  />
                ),
                children: [
                  {
                    path: AppRoutes.CREDIT_CARDS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/credit-cards/presentation/pages/credit-cards.page')
                      ).CreditCardsPage,
                    }),
                  },
                  {
                    path: AppRoutes.CREDIT_CARD_INVOICES,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/credit-cards/presentation/pages/credit-card-invoices.page')
                      ).CreditCardInvoicesPage,
                    }),
                  },
                  {
                    path: AppRoutes.CREDIT_CARD_PURCHASES,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/credit-cards/presentation/pages/credit-card-purchases.page')
                      ).CreditCardPurchasesPage,
                    }),
                  },
                ],
              },
              {
                path: AppRoutes.FINANCIAL_SETTINGS,
                lazy: async () => ({
                  Component: (
                    await import('@/modules/preferences/presentation/pages/financial-settings.page')
                  ).FinancialSettingsPage,
                }),
              },
              {
                path: AppRoutes.ACCOUNT,
                lazy: async () => ({
                  Component: (
                    await import('@/modules/users/presentation/pages/account.page')
                  ).AccountPage,
                }),
              },
              {
                Component: AdminGuard,
                children: [
                  {
                    path: AppRoutes.CHANGE_REQUESTS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/users/presentation/pages/change-requests.page')
                      ).ChangeRequestsPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard ability={{ action: 'READ', subject: 'USER' }} />
                ),
                children: [
                  {
                    path: AppRoutes.USERS,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/users/presentation/pages/users.page')
                      ).UsersPage,
                    }),
                  },
                ],
              },
              {
                element: (
                  <AbilityGuard ability={{ action: 'READ', subject: 'ROLE' }} />
                ),
                children: [
                  {
                    path: AppRoutes.ROLES,
                    lazy: async () => ({
                      Component: (
                        await import('@/modules/authorization/presentation/pages/roles.page')
                      ).RolesPage,
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        Component: GuestGuard,
        children: [
          {
            Component: AuthLayout,
            children: [
              {
                path: AppRoutes.LOGIN,
                lazy: async () => ({
                  Component: (
                    await import('@/modules/auth/presentation/pages/login.page')
                  ).LoginPage,
                }),
              },
              {
                path: AppRoutes.FORGOT_PASSWORD,
                lazy: async () => ({
                  Component: (
                    await import('@/modules/auth/presentation/pages/forgot-password.page')
                  ).ForgotPasswordPage,
                }),
              },
              {
                path: AppRoutes.RESEND_CONFIRMATION,
                lazy: async () => ({
                  Component: (
                    await import('@/modules/auth/presentation/pages/resend-confirmation.page')
                  ).ResendConfirmationPage,
                }),
              },
            ],
          },
        ],
      },
      {
        Component: AuthLayout,
        children: [
          {
            path: AppRoutes.RESET_PASSWORD,
            lazy: async () => ({
              Component: (
                await import('@/modules/auth/presentation/pages/reset-password.page')
              ).ResetPasswordPage,
            }),
          },
          {
            path: AppRoutes.CONFIRM_EMAIL,
            lazy: async () => ({
              Component: (
                await import('@/modules/auth/presentation/pages/confirm-email.page')
              ).ConfirmEmailPage,
            }),
          },
        ],
      },
      { path: AppRoutes.NOT_FOUND, Component: NotFoundPage },
    ],
  },
];
