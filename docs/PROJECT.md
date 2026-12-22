# Project context

Purpose, current scope, architecture, and source layout. Engineering rules are in
[`conventions.md`](conventions.md); setup and tooling are in [`README.md`](../README.md).

## Purpose

The web client of Spend Track, a personal financial organization system, built on the
[spend-track-api](https://github.com/Arthu085/spend-track-api) REST API.

## Stack

- React 19 and TypeScript with strict checking; Vite for development and builds.
- Ant Design 6 for UI components and theming.
- TanStack Query for server state, on top of an Axios HTTP client.
- Zod for runtime validation of environment configuration, API responses, and forms.
- React Router in data mode (`createBrowserRouter`).
- i18next and react-i18next with `pt-BR` (default) and `en`, matching the API.
- Vitest, Testing Library, and jsdom for tests.
- Node.js 24 and npm, ESLint, Prettier, and GitHub Actions CI and deployment.

## Current scope

The foundation is in place: application providers, routing with not-found and error pages, the
HTTP client, and localization. The `auth` module adds sign-in, sign-out,
password recovery, email confirmation, session refresh, and route guards. The main layout adds ability-filtered
navigation and a language switcher. Shared list and form building blocks (paginated tables with
URL-synced pagination and filters, form modals, and API success and error feedback) back the `users` module,
which manages users at `/users`, lets every signed-in user edit their own profile and change their
own password at `/account`,
and lets an admin approve or reject changes another admin requested at `/account/change-requests`.
The `authorization` module shows each role's permissions at `/roles` and lets a user with the
ability change them. The `home` module's page at `/home` links to every page the user can reach. The
financial foundation covers the `dashboard` module at `/`, the default page after sign-in (monthly
balances with month navigation and the spending perspective), the `transactions` module at
`/transactions` (planned and completed income, expenses, and transfers), the `recurrences` module
at `/recurrences` (recurring income, expenses, card charges, and investment contributions with
their occurrences), the
`budgets` module at `/budgets` (monthly overall and category limits), the `simulations` module at `/simulator` (the coming months with and without hypothetical items), the `investments` module at `/investments` (investments, reserves, and goals with contributions, withdrawals, and valuations), the `accounts` module at `/accounts`, the `credit-cards` module at `/credit-cards` and `/credit-card-purchases` (cards,
invoices, installment purchases, refunds, and invoice payments), and financial settings at `/settings` (the `preferences` module with the personal transaction categories of the
`transaction-categories` module). The production build is an installable progressive web app (see
[Progressive web app](#progressive-web-app)).

## Architecture

### Source layout

| Path                    | Responsibility                                                   |
| ----------------------- | ---------------------------------------------------------------- |
| `src/main.tsx`          | Bootstrap: initialize i18n, import global styles, mount React    |
| `src/App.tsx`           | Compose the application providers and router                     |
| `src/core/config/`      | Validated environment, Ant Design theme, TanStack Query client   |
| `src/core/http/`        | Axios client and API error helpers                               |
| `src/core/i18n/`        | i18next setup, language preference, switcher, and translations   |
| `src/core/layout/`      | Main layout, with its `header/` and `sidebar/` parts             |
| `src/core/providers/`   | Application-wide providers                                       |
| `src/core/router/`      | Route paths (`app-routes.ts`), route tree (`routes.tsx`), router |
| `src/core/theme/`       | Theme mode preference and the floating theme toggle              |
| `src/core/pwa/`         | Service worker update prompt and offline banner                  |
| `src/core/pages/`       | Application-level pages: not found and route error               |
| `src/modules/<name>/`   | Self-contained feature modules                                   |
| `src/shared/`           | Domain-agnostic components, hooks, and form and list helpers     |
| `src/test/setup.ts`     | Vitest setup: jest-dom matchers, i18n, jsdom gaps, cleanup       |
| `src/test/*`            | Test helpers: HTTP route stubs and rendering a route in memory   |
| `public/`, `index.html` | Static assets and the HTML entry point                           |

`core/` holds application wiring, `modules/` holds features, and `shared/` holds domain-agnostic
components, hooks, and utilities that more than one page or module needs. Import across
folders with the `@/` alias (`@/core/...`); use relative imports within a folder.

### Modules

A module groups its code by layer, creating only the layers it needs:

| Layer           | Contents                                                       |
| --------------- | -------------------------------------------------------------- |
| `domain/`       | Types, Zod schemas, and constants that mirror the API contract |
| `infra/`        | API calls through `httpClient`, and TanStack Query hooks       |
| `presentation/` | Pages, components, and UI hooks                                |

### HTTP client

`httpClient` (`src/core/http/http-client.ts`) targets `${VITE_API_URL}/api` and implements the API
session contract:

- **Cookies:** requests are sent with credentials; the API keeps tokens in httpOnly cookies, so the
  client never stores or sends tokens itself.
- **Language:** every request sends `Accept-Language` with the current i18n language, so API
  messages come back localized.
- **CSRF:** unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`) send `X-CSRF-Token`. The token is kept
  in memory, bootstrapped once from `GET /auth/csrf` (concurrent requests share one bootstrap), and
  replaced whenever a response carries a new `X-CSRF-Token` header (login, refresh).
- **CSRF recovery:** an unsafe request answered with `403` bootstraps the token again and is
  retried once only when the token changed, which recovers from a token invalidated by a login in
  another tab. The API has no machine-readable CSRF error, but `GET /auth/csrf` keeps a token that
  is still bound to the session, so an unchanged token means the `403` was a business rule (such
  as an unconfirmed email) and the request is not replayed.

- **Session refresh:** a request answered with `401` triggers one `POST /auth/refresh` and is
  retried once. `/auth/login` and `/auth/refresh` are exempt. The API revokes every session when a
  refresh token is used twice, so refreshes are serialized: concurrent `401`s in a tab share one
  refresh, and tabs take the `auth-session` Web Lock (where the browser supports it). If
  the refresh answers `401` or `403`, the original `401` is rejected; other refresh failures
  (network, `5xx`) reject with their own error and leave the session alone. The refresh has no
  timeout, so a rotation the API already applied is never abandoned.
- **Envelope:** successful responses are `{ data, meta }`, where `meta.message` is the API's
  localized success message when the route declares one. `parseApiResponse` validates the envelope
  and returns `data` parsed with the given Zod schema plus `meta`; `parseApiData` returns only
  `data`. `parsePaginatedResponse` parses a list route's items and its `meta.total`, `meta.page`,
  and `meta.limit`.

`httpClient.clearCsrfToken()` drops the stored token after sign-out, so the next unsafe request
bootstraps a new one. `httpClient.withSessionLock(task)` runs a task under the same Web Lock as
refreshes; login uses it, so a refresh in another tab cannot finish after it and overwrite the new
session's cookies with the previous session's tokens. Logout does not need it: it ends every
session anyway, and it needs a valid access token, so a `401` on it must be able to refresh.

`getApiErrorMessage` returns the API's localized `message`, or a localized fallback for network,
timeout, and unexpected errors. DTO validation `400`s send `message` as an array of localized
messages, which it joins with `; `. When an API error includes `auditId`, the message also displays
a localized reference label with that value for support investigations.

`fetchPdf(url, { params, paramsSerializer })` (`src/core/http/fetch-pdf.ts`) requests a PDF, which the
API sends without the envelope, as a `Blob` with a 30-second timeout instead of the default 10. With
that response type an API error body is also a `Blob`, so it is converted to JSON before the error is
rethrown and `getApiErrorMessage` shows the API's message. A successful response that is not
`application/pdf` is rejected.

### Server state

TanStack Query owns server state. Queries are fresh for 30 seconds, do not refetch on window focus,
and retry up to twice except on `4xx` responses; mutations never retry. Authentication queries use
the revalidation policy described below. Keep server data in queries instead of copying it into
component state.

A query or mutation that still fails with `401` (the refresh failed) means the session is gone:
the query client calls `clearSession`, which sets the session to signed out and removes every
other cached query, so the guards send the user to the login page. Mount authenticated queries only under
`AuthGuard`, which unmounts them when the session ends; a query outside it would refetch, fail,
and clear the session again.

### Authentication

The `auth` module mirrors the API's cookie session; the browser never sees a token.

- **Session:** `useSession()` reads `GET /users/me` and keeps the `UserDetail` (or `null` when the
  API answers `401` or `403`). Session and effective abilities queries stay fresh for one minute;
  returning to a visible application or reconnecting revalidates stale active queries while signed
  in. A locally cleared session stays signed out until login or a cross-tab sign-in event. Mounting
  another consumer or navigating does not trigger revalidation. Transient background failures keep
  the cached session and abilities; initial failures reach the route error boundary. A revoked
  session clears protected cached data and notifies other tabs through the existing sign-out
  mechanism. Sign-in stores the user it returns; sign-out and a successful password reset call
  `clearSession`, and clearing a session also drops the CSRF token. Updating the signed-in user
  through user management also calls `clearSession` immediately; updating another user only
  refreshes the users queries. Sign-out ends every session of the user, as the API defines.
- **Other tabs:** the auth cookies are shared by every tab, so tabs keep their session state in
  sync over the `auth-session` `BroadcastChannel` (`session-channel.ts`; skipped where the browser
  lacks it). `clearSession` posts `signed-out` and sign-in posts `signed-in`; `AppProviders`
  subscribes through `syncSessionAcrossTabs`. Every tab that receives a message drops its CSRF
  token. On `signed-out` it clears its session without posting again, so its guards send it to the
  login page; on `signed-in` it removes every other cached query and refetches the session, so a
  tab left on a guest page moves into the app.
- **Guards:** `AuthGuard` wraps protected routes and redirects to `/login`; `GuestGuard` wraps
  login, forgot-password, and resend-confirmation and always sends a signed-in user home, so every
  login lands on the home page. Both show a full-page loader while the session loads; the guest guard resolves before
  mounting the authentication card, so the card does not resize around that loader.
- **Pages:** login, forgot-password, and reset-password (`/reset-password?token=...`, the API's
  default `MAIL_RESET_PASSWORD_PATH`) render inside `AuthLayout`, which shows the application
  version below the card. Reset-password works with or
  without a session. There is no self-registration. A failed submit on any of these pages, and on
  the email confirmation pages below, opens the error dialog; a rejected reset link's dialog links
  to forgot-password.
- **Email confirmation:** `/confirm-email?token=...` (the API's default `MAIL_CONFIRM_EMAIL_PATH`)
  confirms the address only when the user clicks its button, so link scanners and repeated effects
  cannot spend the single-use token; it works with or without a session. A rejected link's error
  dialog links to `/resend-confirmation`, a guest page that asks for the email and, like forgot-password, answers
  the same for every address. A login rejected with `403` (the API's unconfirmed-email answer)
  opens an error dialog linking to that page with the typed email filled in.
- **Forms:** Ant Design forms validate fields with Zod schemas from the module's `domain/` through
  `zodRule` (`src/shared/forms/`). Length limits mirror the API: email up to 255 characters
  with a local part up to 64, passwords up to 128, and new passwords at least 8. New passwords (reset, create user, and change
  own password) must also mix an ASCII lowercase letter, an ASCII uppercase letter, an ASCII digit,
  and a character that is not an ASCII letter or digit (`STRONG_PASSWORD_PATTERN`), as the API
  requires. A new password that is too short or misses a character class gets one message that
  states the whole rule. Login and current-password fields keep only the length limit, so older
  passwords still sign in.

### Authorization and navigation

The `authorization` module reads the caller's effective abilities from `GET /users/me/abilities`
as `{ action, subject }` pairs (`useAbilities()`), and `hasAbility` checks one pair. Abilities only
show or hide UI; the API still enforces every route. The query is mounted under `AuthGuard` and is
removed with the rest of the cache when the session ends. `AbilitySummary` lists abilities grouped
by subject (`groupAbilitiesBySubject`), with API action and subject labels when supplied, known
frontend translations for bare pairs, and the API identifier for new untranslated actions or
subjects. Permission schemas and grouping accept new nonempty action and subject identifiers
without a frontend catalog change.

`AbilityGuard` wraps routes that need an ability: it shows a loader while abilities load, the
forbidden page, naming the required ability, when the user lacks it (or redirects to `redirectTo` when given), and the route otherwise. A failed initial abilities query
is thrown to the route error boundary. `useRoles()` reads `GET /roles` (`READ` on `ROLE`), and
`RoleSelect` offers those roles with their localized labels and explicit loading and error states.
User forms offer active roles and retain assigned inactive roles visibly; inactive roles can be
removed but cannot be newly selected. Filters opt in to inactive roles. Without `READ` on `ROLE`,
the selector uses only roles already supplied by the session and edited user, explains that the list
is limited, and avoids a forbidden catalog request. The API still decides whether an assignment is
allowed. Role management is described under
[Roles](#roles).

`MainLayout` (`src/core/layout/main.layout.tsx`, with header parts in `header/` and sidebar parts in `sidebar/`) wraps every signed-in page: a side menu whose title links home
and whose bottom holds the theme toggle (see [Theme](#theme)), a sign-out button, and the application version (see [Application version](#application-version)), and a header with a sidebar toggle, the language switcher, and a user menu (opened from the user's
name) that links to the account page and signs out. `MainLayout` only composes `MainSidebar` (side menu or drawer, rendering
`SidebarNavigation`, `SidebarSectionsToggle`, `SidebarThemeToggle`, and `SidebarLogoutButton`) and `MainHeader` (sidebar toggle, language switcher,
and `UserMenu`), and holds the sidebar state both share. The toggle collapses the side menu into an
icon-only rail (the full logo becomes the wallet symbol) and expands it again. Hovering an entry shows its
full name: a tooltip in the rail and the link `title` in the expanded menu, where long names are cut. The side menu starts expanded,
and `useSidebarCollapsed` stores the choice in `localStorage` (`sidebar-collapsed`), so it survives
reloads and sign-ins. Below the `lg` breakpoint there is no side menu: the toggle opens the same
title and menu in a drawer from the left, which closes when a link is followed, on a click outside
it, or with Escape, and the header and page use narrower padding. For a user holding `ADMIN`, the
user menu also links to the change requests page, and a dot on the user's name and a count on that entry show pending
change requests. Menu
entries are declared in `sidebar/navigation.ts` as titled sections (`navigationSections`), with shared user
and the user, role, and finance page metadata in `core/router/page-metadata.ts` also used by home
shortcuts. General holds Home and the dashboard; Cash flow lists transactions, recurrences,
budgets, and the simulator; Accounts and cards lists accounts, credit cards, and card purchases; Investments and Settings hold the
investments and financial settings pages. Financial entries need `READ` on their subject (see
[Financial abilities](#financial-abilities)); Home and financial settings are shown to every signed-in user. Administration lists the ability-filtered Users and Roles entries. An entry with an `ability` is shown only when the
user has it, and while abilities load, only entries without one are shown; a section with no visible
entry is hidden. In the expanded menu each section is a collapsible submenu: clicking its title
shows or hides its entries, several sections can be open at once, and the section holding the
current page opens whenever that page changes. A button beside the logo expands every section
at once, or collapses them all when every section is already open. The collapsed rail shows every entry's icon and
separates sections with dividers. In the collapsed rail the bottom buttons show only their icons, with tooltips. The menu scrolls
vertically between the fixed title and bottom buttons when
its entries do not fit.

### Lists and forms

Shared building blocks for feature pages:

- **Page header:** `ListPageHeader` (`src/shared/list/`) shows a listing page's title and optional
  `description` with its `primaryAction` (create) and `secondaryActions` (such as print). The actions
  sit beside the title, with the primary one last, and wrap below it when the title would get too
  narrow. Below 576px each action has its own full-width row below the title, with the primary one
  first. Actions that open another page, such as the one between
  credit cards and card purchases, use `ButtonLink` (`src/shared/components/`), a router link that
  looks like a button.
- **List parameters:** `useListParams(filterShape)` (`src/shared/list/`) keeps `page`, `limit`, and
  filters in the URL search string, so a list survives reloads and works with the browser history.
  Each filter is a string parsed with its Zod schema; an invalid or empty value is ignored, as are
  an invalid `page` or a `limit` outside `1`–`50` (the API's cap; the page-size options are `10`,
  `20`, and `50`). The API defaults (`page` 1, `limit` 20) are left out of the URL. Default
  filters, passed as the second argument, apply when the URL has no value for them and are left
  out of the URL too; clearing a filter that has a default restores it. Applying filters trims
  them and returns to the first page. Include `page`, `limit`, and the filters in
  the list query's key.
- **Sorting:** `useListSorting(sortBySchema)` keeps optional `sortBy` and `sortOrder`
  (`ASC` or `DESC`) in the URL and supplies controlled table column sort indicators. Column
  clicks cycle ascending, descending, and the original server order. Sorting resets the page
  while preserving filters, page size, and other query parameters. Invalid fields, directions,
  and repeated sorting parameters are ignored; a field without a direction uses `ASC`.
  Include sorting in API requests and query keys. Filtering and pagination preserve sorting.
- **Tables:** `PaginatedTable` renders a list query's `PaginatedResponse` in an Ant Design table
  whose pagination reads and writes the list parameters, with the total count and an error alert.
  Wide tables scroll horizontally inside their own container (`scroll={{ x: 'max-content' }}`
  unless the page passes another `scroll`), and on phone widths the pagination switches to its
  small simple form. Use `placeholderData: keepPreviousData` on list queries so rows stay visible
  while a page loads.
- **Filters:** `ListFiltersForm` wraps filter fields in a search form initialized from the URL.
  It lays the `Form.Item` children out in a responsive grid with labels above the fields, one
  column on phones and up to six on wide screens, with the clear action aligned to the fields.
  A change applies automatically after `FILTERS_DEBOUNCE_MS` (400 ms) without the last change, and
  a clear action resets every filter. When the URL changes from elsewhere (clear, browser history),
  pending edits are canceled and the fields follow it, including pagination-only navigation;
  a typed value is kept while it trims to the applied filter. Its field ids
  are prefixed with `list-filters`, so a form modal on the same page can reuse field names.
- **Form modals:** `FormModal` (`src/shared/forms/`) renders a vertical Ant Design form in a modal
  with a submit button, disables it while submitting, and destroys its fields when hidden, so each
  opening starts from `initialValues`. A failed submit reports its error through the feedback
  modal, so the form stays open with the typed values. `readOnly` disables every field, ignores
  submits, and leaves only a close button, for records that can be viewed but not changed.
  `submitText` replaces the submit button's default "Save" text. `width`
  widens the modal for forms that lay compact fields side by side. `useModalTarget` holds a
  modal's open flag and the record it shows, and keeps that record while the modal closes, so the
  title and fields do not change during the closing animation.
- **Inputs:** `RecordStatusSelect` offers the shared `ACTIVE`/`INACTIVE` record status
  (`src/shared/domain/`) with localized labels.
- **Reference selects:** `ReferenceSelect` (`src/shared/forms/`) picks records of an API list
  (`{ uuid, name }` items) as a `Form.Item` child, single or with `mode="multiple"`, and passes the
  usual Select props through. It searches on the server: the typed term is trimmed and debounced
  by `REFERENCE_SEARCH_DEBOUNCE_MS` (300 ms, through `useDebouncedValue` in `src/shared/hooks/`),
  an empty term shows the first page, the previous results stay while the next load, and the
  dropdown shows a loading or no-results state. It takes TanStack `queryOptions` factories, not
  hooks: `listQuery(search)` returns the items, and `detailQuery(uuid)` loads one record. Labels of
  selected values survive later searches; a selected value the select has never listed (a URL
  filter, an edited record outside the first page) is labeled through `detailQuery` once the first
  page has loaded. `references` supplies records whose labels are already known, such as an edited
  record's inactive account, which detail routes refuse; they are also offered while the search is
  empty. `exclude` hides values chosen in other fields. The users module and each financial
  module export the factories from `infra/*.queries.ts`, as accounts do: `accountsQuery(params)` for
  the list and `accountQuery(uuid)` for one record, which the `use*` hooks build on so query keys and
  invalidation stay the same, and `accountReferencesQuery(params)`, the list for selects, which adds
  the `name` search to the screen's fixed filters (such as `status: 'ACTIVE'` or a category kind)
  and requests `MAX_PAGE_SIZE` items.
- **Date ranges:** `DatePicker.RangePicker` takes `format={dateInputFormat(i18n.language)}`, like
  every date picker, because Ant Design's locales default to `YYYY-MM-DD`. In a form, prevent the
  default action of Enter in it, or confirming the first date submits the form. Below 576px
  `src/index.css` shows one month instead of two.
- **PDFs:** `openPdf(pdf, fileName)` (`src/shared/files/open-pdf.ts`) shows the `Blob` a `fetchPdf`
  request returned in a new tab. Call it once the PDF has arrived, so a failed request never opens a
  tab. Browsers allow a new tab only for a few seconds after the user's click; when the PDF takes
  longer, or pop-ups are blocked, the file is downloaded as `fileName` instead. The object URL is
  released when the tab is closed, so reloading or saving the PDF keeps working until then.
- **Reports:** `src/shared/reports/` holds the pieces every report modal shares. `PrintReportButton`
  goes in the page's `secondaryActions`. `ReportModal` wraps `FormModal` with the **Generate PDF**
  button and the orientation radio, opens the PDF through `useOpenReport` (`fetchPdf`, then
  `openPdf` with the modal title as the file name), shows errors in the error dialog, and stays
  open with its values after a report, so another can follow. `ReportPeriodField` is the optional
  period range picker (Enter never submits it), and `IncludeInactiveField` the inactive records
  checkbox. `report-options.ts` converts a form to the shared query: portrait by default, because the
  API defaults to landscape, the browser's time zone, and `from`/`to` dates.
- **Success messages:** a mutation opts in by calling `useApiSuccessMessage()`
  (`src/shared/feedback/`) and passing its result to `onSuccess`; it shows the response's
  `meta.message` with Ant Design's `message.success`, or a generic localized message when the API
  sends none. It needs the Ant Design `App` provider, which `AppProviders` and the test renderer
  supply. `AppProviders` opens messages and notifications below the main layout header and lets
  clicks pass through their list containers, so only the visible notices catch the pointer.
  It also centers every Ant Design modal vertically, including the `App` hook's dialogs.
- **Error and warning modals:** a save or action that fails reports it in a separate dialog
  instead of an inline alert. `useFeedbackModal()` (`src/shared/feedback/`) returns
  `showError(error)`, which opens Ant Design's `modal.error` with a localized title and the
  `getApiErrorMessage` text, and `confirmWarning({ title, content, okText, onOk })`, which opens a
  warning with OK and cancel buttons and runs `onOk` only when confirmed.
  `showErrorWithLink(error, { to, state, label })` adds a link below the message; following it
  closes the dialog and navigates to `to` with the router `state`. The dialogs render in the `App`
  provider's holder, outside the router, so the link navigates through the page's `useNavigate`
  instead of a router `Link`. Pass `showError` to a mutation's `onError` (or call one of them from
  it); never call them while rendering. The dialogs stack above an open modal; closing them
  returns to it. Inline alerts remain for form field validation, failed page or table loads, and
  informational notices.

### Financial data

Every signed-in user, including an admin, sees only their own accounts, personal categories,
preferences, and dashboard; the API enforces this and answers `404` for another user's records.
Abilities decide which financial modules a user reaches, as described in
[Financial abilities](#financial-abilities). Amounts travel as decimal strings in BRL (`"1020.80"`, up to
two decimals) and stay strings in the client: `moneySchema` validates them (`positiveMoneyInputSchema`
for amounts that must be greater than zero, `nonNegativeMoneyInputSchema` for zero or more), `MoneyText` formats them with `Intl.NumberFormat` and
marks negative values (`signed` also shows the sign and marks positive values), and `MoneyInput` edits them in string mode so
they are never rounded through a JavaScript number. Calendar dates without a time travel as
`YYYY-MM-DD`; `formatDateOnly` shows them without a time-zone shift, `dateInputFormat` gives the
date picker the day order of the current language, and `todayDateOnly` gives today's date in
`America/Sao_Paulo`, the calendar the API uses (`shared/date/date-only.ts`). Monthly pages share
`MonthNavigator` (previous, next, and a link back to the current month) and `useMonthParam`, which
keeps the month in the URL (`?year=2026&month=11`) and returns a paginated list to its first page
(`shared/date/`).

### Financial abilities

Each financial module has an ability subject, and the API checks it on every route by HTTP method:
`GET` needs `READ`, `POST` needs `CREATE` and `READ`, `PATCH` and `PUT` need `UPDATE` and `READ`, and
`DELETE` needs `DELETE` and `READ` (report PDFs are `GET`s and need `READ`). A missing ability is a
`403` whose message `getApiErrorMessage` shows like any other API error. `POST /simulations` writes
nothing and needs only `READ` on `DASHBOARD`. Financial settings
preferences need no ability.

| Subject                | Pages and API routes                                                           |
| ---------------------- | ------------------------------------------------------------------------------ |
| `DASHBOARD`            | `/`, `GET /dashboard`, `/simulator`, and `POST /simulations`                   |
| `TRANSACTION`          | `/transactions`, transactions, pending confirmations, and bulk confirmation    |
| `RECURRENCE`           | `/recurrences`, recurrences, occurrences, and saving plans                     |
| `BUDGET`               | `/budgets` and `/budgets/:year/:month`                                         |
| `INVESTMENT`           | `/investments`, `/investments/:uuid/movements`, movements, and valuations      |
| `ACCOUNT`              | `/accounts` and accounts                                                       |
| `CREDIT_CARD`          | `/credit-cards`, its invoices, `/credit-card-purchases`, payments, and refunds |
| `TRANSACTION_CATEGORY` | The categories panel of `/settings` and `/transaction-categories`              |

Each financial page route sits behind `AbilityGuard` with `READ` on its subject, and its menu entry
and home shortcut need the same ability. Without `READ` on `DASHBOARD`, `/` (where sign-in lands)
redirects to `/home` instead of showing the forbidden page. `/settings` stays open to everyone, and
its categories panel needs `READ` on `TRANSACTION_CATEGORY`. Page actions follow the API rule:
`useCan()` (`authorization/infra/abilities.queries.ts`) returns `can(action, subject)`, which for an
action other than `READ` also requires `READ` on the subject. Create buttons and actions that post a
record (contributions, withdrawals, valuations, refunds, invoice payments, creating or copying a
month's budget) need `CREATE`; edit buttons, status switches, and state changes (complete, confirm
pending transactions in bulk, cancel, pause, end, confirm or skip an occurrence, cancel a payment,
edit a budget) need `UPDATE`; delete buttons need `DELETE`. Actions the user cannot perform are
hidden, and print buttons stay on every page the user can read.

Some screens also read other modules. `can(action, subject, dependencies)` additionally requires
`READ` on each dependency, so a form whose selects list another module is hidden instead of opening
onto a `403`. The dependency lists live next to their forms (`*.dependencies.ts`). Display-only uses
degrade: a filter select is dropped, a link to a page the user cannot open is hidden, and a query to
a module the user cannot read is not sent.

| Screen or action                                                                 | Depends on                        | Without the dependency                                                                           |
| -------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------ |
| Transaction form (create, edit, view a canceled one; also from the dashboard)    | `ACCOUNT`, `TRANSACTION_CATEGORY` | Hidden; complete, cancel, and delete stay                                                        |
| Transactions filters and report                                                  | `ACCOUNT`, `TRANSACTION_CATEGORY` | The account or category select is dropped                                                        |
| Card purchase form (create, edit; also from the dashboard)                       | `TRANSACTION_CATEGORY`            | Hidden; refunds and deletion stay                                                                |
| Card purchases filters and report                                                | `TRANSACTION_CATEGORY`            | The category select is dropped                                                                   |
| Invoice payment and historical payment                                           | `ACCOUNT`                         | Hidden; canceling a payment stays                                                                |
| Recurrence form (create, edit)                                                   | `ACCOUNT`, `TRANSACTION_CATEGORY` | Hidden; pause, resume, end, and occurrence actions stay                                          |
| Recurrence form card charges and investment contributions                        | `CREDIT_CARD`, `INVESTMENT`       | The card target or the contribution type is not offered, and `GET /credit-cards` is not sent     |
| Investment contribution and withdrawal (also from the dashboard)                 | `ACCOUNT`                         | Hidden; valuation stays                                                                          |
| Investments "Recurring contributions" link                                       | `RECURRENCE`                      | Hidden                                                                                           |
| Investment contribution amount prefill (also from the dashboard)                 | `RECURRENCE`                      | `GET /recurrences` is not sent and the amount starts empty                                       |
| Simulator card purchases and card expenses                                       | `CREDIT_CARD`                     | Not offered, and `GET /credit-cards` is not sent                                                 |
| Simulator "Record"                                                               | The opened form's abilities       | Hidden                                                                                           |
| Budget form (create, edit, copy)                                                 | `TRANSACTION_CATEGORY`            | Hidden; deletion stays                                                                           |
| Budgets page figures                                                             | `DASHBOARD`                       | `GET /dashboard` is not sent; a card lists the overall and category limits without spent amounts |
| Dashboard links (attention strip, card footers, view all, manage, add account)   | The linked page's subject         | The link is hidden; the attention message stays                                                  |
| Dashboard actions (complete, confirm pending, view invoice, saving plan actions) | Their own subject and action      | Hidden                                                                                           |

### Home

`/home` greets the user by name and shows a card linking to each page they can reach, declared in
`home-shortcuts.ts`: the dashboard, transactions, recurrences, budgets, the simulator, investments, accounts, credit cards, card purchases, Users,
and Roles with the same abilities as their menu entries, financial settings and My account for everyone, and Change requests only for
a user holding `ADMIN`, with the pending count. Its shortcut grid shows a skeleton until the initial
abilities query settles, so late permission-based entries do not move existing shortcuts.

### Dashboard

`/` is where sign-in lands unless the guards remembered another page (see
[Authentication](#authentication)), and the not-found and forbidden pages link back to it. Its header
greets the user, offers a single "New" menu for creating, and holds the month navigation and the
perspective switch; page navigation stays in the sidebar. It reads `GET /dashboard` for one month:
the period (with its timing and remaining days), the spending perspective, the actual, projected,
and available balances, and the balance of each active account. A user without accounts sees the
invitation to add one right below the month. Previous and next buttons move through past and future months and keep the month in the URL
(`?year=2026&month=11`); without it the API picks the user's default month. The perspective switch
saves the preference with `PATCH /preferences` and reloads the dashboard, and a line below it says what the
selected perspective changes: card spending moves between months, balances and invoices never do. Account, category,
preference, transaction, credit card, recurrence, budget, and investment mutations invalidate the dashboard query;
account and category mutations also invalidate the transactions, credit card, and recurrence
queries (account mutations also the investment queries) (category mutations also the budget queries), which show their names and colors. The projected balance adds every planned
transaction and planned investment contribution or withdrawal dated up to the end of the month,
overdue ones included, to the actual balance; the
available balance subtracts what is still due on the invoices through the month and the planned recurring card
charges expected on them (`creditCards.plannedDue`) from the projected one. When the user prefers isolated
months (`availableBalanceMode` `MONTHLY`), a future month also subtracts `balances.carriedOver`, what earlier
months leave, and the explanation below the available balance names that amount instead of the default one.

Each card (the overview, income, expenses, net result, budget limits, upcoming, expenses by
category, credit card invoices, investments, and balances by account) has a collapse button next to
its title and header links or actions. A collapsed card shows only that header, with its height
fitted to it instead of matching the cards beside it, and does not render its content; the button
names the card and exposes the state with `aria-expanded`. The page opens with the cards listed in
the `collapsedDashboardCards` preference from `GET /preferences` collapsed and every other card
expanded (all expanded when the preferences cannot load). Collapsing or expanding a card changes
only the open page and never saves the preference. The "Needs attention" warning is not a card and
cannot be collapsed.

While the first month or the preferences load, a skeleton shaped like the header controls and the
page's sections holds their place, so collapsed cards never flash open. Moving to another month keeps the previous month's figures on screen, dimmed
and marked busy, while the navigator already shows the requested month (without its timing tag)
with a spinner until it arrives, so further clicks move on from the requested month. When the
dashboard cannot load, an error with the API message offers to try again and the month navigator
stays available (on the current month when the URL has none); when a refresh fails after a month
has loaded, a warning says the figures on screen are the last ones loaded and offers to try again.

The overview opens the page. The available balance leads it as the dominant figure, with the
actual and projected balances smaller below it, each with its explanation. Next to them, the
amount left to spend (`spendingGuidance.remaining`, the lower of what the overall limit leaves and
the available balance) sits above the informational daily allowance (a dash once no days are
left). When the month has an overall limit, a pace line compares the share of the limit
already used (paid and planned expenses) with the share of the month elapsed (the days
already gone in the current month, all of a past month) and says whether spending is on
track, faster than the month (more than 10 percentage points ahead), or over budget. A future
month shows no pace.

A compact "Needs attention" warning lists, only when present, a negative available balance
(with the amount missing), overdue card invoices and closed invoices still awaiting payment (with
the amount due), overdue planned transactions among those shown as upcoming, overdue planned
card charges, and an overall or category budget limit exceeded. Each item links to the page that
resolves it: accounts, credit cards, the month on the transactions or budgets page, or
recurrences. Nothing is shown when no item applies; everything is derived from the dashboard
response.

Transaction indicators, each with its own empty state:

- **Income and expenses:** the month's total of each, split into completed (received or paid) and
  pending (planned), with a bar showing the completed share. Canceled transactions and transfers
  never count. Next to them, the net result (income minus expenses) shows with its sign, in green
  when positive and red when negative, with the savings rate (net result over income, a dash
  without income) and the realized net result of completed transactions only.
- **Upcoming:** up to ten planned transactions dated up to the end of the month, oldest first, with
  an overdue tag, the category or transfer route, and a quick action that marks one as completed
  (asking for the effective date, today by default). When more exist, the card says how many and
  links to the month on the transactions page.
- **Confirm pending transactions:** a labeled button on the upcoming card opens a review of every
  planned income, expense, and transfer up to the end of the month, not just the ten shown on the
  card. Nothing changes before confirming there. Rows that are due start selected, rows dated after
  today stay visible but unselected until chosen, and rows that cannot be confirmed are disabled
  with the reason. One effective date (today by default) applies to all rows, each row can override
  it, and a date after today or before the account's opening date blocks the submit. The modal
  totals the selection by type and says that card charges and investment contributions are not included. Confirming
  sends `PUT /transactions/bulk-confirmation`, and the button needs `UPDATE` on `TRANSACTION`. Selections over
  200 go out sequentially in chunks of 200 and their results are aggregated. After a partial failure
  the modal lists only the failed rows with their reasons and retries only those. The review stays
  open with that state whatever the background refresh of the list answers.
- **Expenses by category:** each category's total with a bar for its share of the month's expenses
  (in the category color) and its paid and pending amounts.
- **Credit card invoices:** the month's card spending, what is still due on every invoice, and the
  invoices of the month plus older ones still due, with their card, due date, status, and amount
  due. Each opens the invoice detail (see [Credit cards](#credit-cards)). The month's planned
  recurring card charges (`creditCards.planned`) appear next to its card spending. Charges still
  unconfirmed on the invoices through the month (`creditCards.plannedDue`) show their total and a
  list of up to ten, oldest first, with their date, an overdue tag, card, and invoice month, and a
  link to the recurrences page. The list sits in a section collapsed by default whose header shows
  how many charges are planned and how many of the listed ones are overdue. The API
  counts card spending in `expenses` and `expensesByCategory` by purchase date or by invoice month,
  following the perspective, and counts planned recurring card charges as pending expenses; invoice
  payments are never expenses.
- **Budget limits:** the month's overall limit and each category limit with its paid and pending
  spending, what is left, and how much it is exceeded by (see [Budgets](#budgets)). It links to the
  month on the budgets page. The spending guidance lives in the overview above, not in this card.
- **Investments and goals:** the total value of active investments, the month's completed
  contributions with a bar for their share of the month's total and the planned amount, the
  withdrawals only when the month has any, and the first three investments with a target and their
  progress (saying how many exist when there are more). It links to the investments page. Sections
  collapsed by default hold the contributions by kind, the portfolio (each active investment with
  its value and target progress, see [Investments](#investments)), and the saving plans; their
  headers count the investments, the plans, the mandatory contributions still to confirm, and the
  overdue ones. Contributions and withdrawals never count as income or expenses.
- **Contributions by kind:** when the month has any, the investments card separates mandatory,
  optional additional, and one-time contributions, each with confirmed and planned amounts.
- **Saving plans:** each monthly contribution with a saving strategy shows the balance for the
  remaining contributions (completed ones have already left it), the mandatory amount, the
  suggested additional amount (or the accepted one), the resulting total, and the retained balance,
  all taken from `investments.savingPlans` for the month. A shortfall is a clear alert and never lowers the mandatory target. A note says that all
  card bills count against this account, because cards are not linked to accounts. In an isolated future month,
  another note names what earlier months leave on the account (`carriedOver`), which the surplus leaves out. Suggestions are
  shown per plan and never added: plans sharing an account get a warning that they draw on the same
  money until one is accepted. A row confirms a planned mandatory occurrence and records an
  additional contribution; nothing is created without that action. The modal prefills the suggestion,
  warns when the amount exceeds it (including a zero suggestion) and requires explicit override
  acknowledgement, keeps the date inside the month, and offers only the planned
  state for a date after today, which is the default for future months. An accepted contribution
  links to the investment's movements, where canceling it frees the month. Acceptance refreshes all
  plans and balances before closing. A stale amount above the current server suggestion is rejected
  unless explicitly acknowledged; a rejection refreshes the open form's suggestion and requires fresh
  acknowledgement after an amount or suggestion change.
- **New:** a header menu opens the transactions form modal (Transaction) or the credit card
  purchase form modal in create mode (Card purchase).

Percentages for the bars are computed for display only (`displaySharePercent`); every amount shown
comes from the API's decimal strings.

Below the `md` breakpoint, the upcoming transactions, card invoices, planned card charges,
investment portfolio, and account balances show compact rows instead of tables, so a phone never
scrolls sideways: each row keeps the name and its secondary line, the amount, the date or due date
with its tags, and the same row action as the table.

### Transactions

`/transactions` lists the transactions of one month, with the month in the URL like the dashboard
and sent to `GET /transactions` as the `from` and `to` dates of that month. Without a month in the
URL it opens on the dashboard's default month from the preferences (current or next, shown after a
loader while the preferences load). It is a `PaginatedTable` filtered by type, state, account
(source or destination), category, and description, all kept in the URL; a malformed account or
category UUID, or a description longer than 150 characters, in the URL is ignored. Changing the month
returns to the first page. Rows show the date (with an overdue tag for planned items dated before today),
description and notes (with a recurring tag for occurrences of a recurrence), type, category,
accounts (`source → destination` for transfers), state with its effective date, and the amount,
negative for expenses. `GET /transactions` also accepts a `recurrenceUuid` filter, which the
client types but does not expose as a page filter. Every column but the actions supports optional
server sorting (`date`, `description`, `type`, `category`, `account`, `state`, `amount`); the
accounts column sorts by the source account's name and the category column by its stored name.

- **Form:** one `FormModal` creates and edits. The type (income, expense, or transfer) is fixed after
  creation and decides the fields: income and expenses need a category of the same kind, transfers
  a destination account other than the source. Account and category selects offer active records
  only (keeping the transaction's current one when it is inactive) and search them on the server
  with `ReferenceSelect`, so records beyond the API's page cap of 50 can be found, and a new
  transaction starts
  from today's date and the default active account, which stays changeable. A new transaction is
  planned or already completed; the effective date of a completed one defaults to its date on the
  API when left empty.
- **States:** planned transactions edit every field but the type. Completed ones edit only the
  description, category, and notes, as the API enforces; the form says to cancel and record a new
  transaction to correct the rest. Canceled ones open read-only. The edit body sends account and
  category references only when they changed, so a transaction keeps an inactive account it already
  had.
- **Actions:** mark as completed (planned only) asks for the effective date, today by default, and
  sends `PUT /transactions/:uuid/state`. Cancel (planned or completed) asks for confirmation in a
  warning dialog; canceled transactions stay as history. Delete is offered only for planned ones,
  after confirmation.
- **Recurring occurrences:** a planned transaction generated by a recurrence carries
  `recurrence: { uuid, occurrenceDate }`; it is completed, edited, or canceled here with the same
  rules as any planned transaction (see [Recurrences](#recurrences)).
- **Report:** the Print button opens a [report modal](#lists-and-forms) for
  `GET /transactions/reports/list`. It starts from the page's month as its period and from the type,
  state, account, and category filters; the period can be changed or cleared, and the description
  filter is not sent.
- **Freshness:** every transaction mutation shows the API message and invalidates the transactions,
  dashboard, accounts, and recurrence queries, because balances and occurrences change.

### Accounts

`/accounts` lists the user's accounts with their type, current balance, opening balance and date,
and the default flag. Like the users list, it is a `PaginatedTable` with page and size in the URL,
filtered by status through `ListFiltersForm` with `RecordStatusSelect` (active by default). The
name, type, opening balance, and status columns support optional server sorting; the computed
current balance does not. Deleting
the last row of a page returns to the previous page. A form modal creates and edits
accounts; marking one as default clears the previous default on the API. The status switch
deactivates or reactivates an account (deactivating also clears its default flag), and delete asks
for confirmation. The API refuses to delete an account that any transaction or card invoice payment
uses (`409`, with a message suggesting deactivation instead), which opens the error dialog with that
message. The form hints explain the opening balance rules the API enforces: no operation can be
dated before the opening date, which moves later only up to the earliest operation (`422`, shown in
the same dialog), while changing the amount shifts the balance by the difference.

- **Report:** the Print button opens a [report modal](#lists-and-forms) for `GET /accounts/reports/list`
  with the account type and whether to print inactive accounts, checked unless the list is filtered to
  active accounts. The PDF lists names, types, opening balances, and current balances.

### Credit cards

The `credit-cards` module mirrors the API's cards, invoices, purchases, refunds, and payments. Card
purchases are not transactions: they never change an account balance until an invoice is paid.

- **Cards:** `/credit-cards` is a `PaginatedTable` filtered by status (active by default) with the
  billing cycle (closing and due days), limit, amount due, available limit, and any credit carried
  over. The name, limit, and status columns support optional server sorting; the computed amount
  due and available limit do not. A form modal creates and edits cards; marking one as default clears the previous default on
  the API. The status switch archives or reactivates a card (archived cards keep their history and
  can still be paid but take no new purchases), and delete asks for confirmation; the API refuses
  to delete a card with purchases or invoice payments, canceled ones included (`409`). Archiving a
  card with planned recurring charges first opens a dialog with their count and total, where the
  user keeps them (still confirmable from their recurrence) or cancels them. Purchases, invoices,
  and payments never change.
- **Invoices:** `/credit-cards/:uuid/invoices` lists a card's invoices, newest first, with the
  reference month, closing and due dates, total, paid and due amounts, and status (open, closed,
  overdue, or paid). Invoices have no column sorting: the API computes them from the ledger in
  memory. The invoice detail modal shows the totals (including credit from the previous
  invoice and credit carried to the next), the charges with their installment number, refunds, and
  payments. The API returns every entry at once, so each of these tables pages on the client, ten
  rows per page with the total count; pagination is hidden when a table fits one page, and each
  invoice opens on the first page. **Pay invoice** asks for an active account (the default one first), the amount (the
  amount due by default; partial payments are allowed, and the API rejects more than the amount
  due), and the date. A payment can be canceled after confirmation; it stays listed as canceled.
- **Historical invoice payments:** **Record historical payment** is a separate invoice action for a
  bill that was paid before the account's opening balance date, when the opening balance already
  reflects that money leaving. It asks for the account (archived accounts are allowed), the amount
  (the amount due by default), and the date, which must be before the account's opening date and
  not in the future. It settles the invoice without moving any account balance. The payments list
  marks these rows with a tag, and canceling one reopens the invoice amount, again without moving a
  balance.
- **Purchases:** `/credit-card-purchases` lists the purchases of one month by purchase date, with
  the month in the URL like the transactions page, filtered by card, category, and description.
  The date, description, card, category, and amount columns support optional server sorting
  (`purchaseDate`, `description`, `card`, `category`, `amount`); card and category sort by name.
  Each row expands to its installments (date, invoice month, amount) and refunds. The create form
  holds a list of purchases, each on an active card with an expense category, amount, date, 1–48
  installments, and optional notes. The first one starts on the default card; each added one
  starts with the card and category of the last one, and every row can change them or be removed
  while more than one is left. Rows are validated one by one, and saving sends them all to
  `POST /credit-card-purchases/batch` (at most 100), which records all or none of them. The API
  splits each amount and puts each installment on a consecutive invoice.
- **Statement import:** the create form has a **Bank** selector (Nubank, the default and only
  option for now) next to **Import statement CSV**, which parses the file with the selected bank's
  parser in the browser and adds one row per installment purchase of the statement (a Nubank
  export is `date,title,amount`, with amounts like `"1.327,69"`), replacing blank rows, for review before saving through the same batch request. Only
  titles ending in ` - Parcela k/N` are imported; payments, credits, fees, and single purchases are
  skipped, and a message reports how many rows were imported and skipped, or that nothing could be
  imported. Each row gets the title without the suffix, `N` installments, the installment amount
  times `N` (in cents), and the row date moved back `k - 1` months (clamped to the end of a shorter
  month). With the API's closing-day rule (a purchase on the closing day goes to the next invoice),
  installment `k` then lands on the imported statement's invoice. Rows take the card and category of the first row. Parsers live in
  `domain/statement-import/`, one per bank, registered in `statement-banks.ts`; supporting another
  bank means adding its parser there. Importing the same statement twice
  records its purchases twice.
  Editing changes only the description, category, and notes, as the API enforces. Delete is offered
  only while the API marks the purchase `deletable`; refund is offered while something is still
  refundable and defaults to the refundable amount and today's date. A refund on an already paid
  invoice becomes credit on the next invoice.
- **Reports:** the cards page and the purchases page each have a Print button that opens a
  [report modal](#lists-and-forms). The cards report (`GET /credit-cards/reports/list`) asks whether
  to print archived cards, checked unless the list is filtered to active cards, and lists limits,
  outstanding amounts, and available limits. The purchases report
  (`GET /credit-cards/reports/purchases`) starts from the page's month as its period and from the
  card and category filters; the period can be changed or cleared.
- **Freshness:** every credit card mutation shows the API message and invalidates the credit card,
  dashboard, accounts, and recurrence queries, because payments change account balances and
  recurrences show card names.

### Recurrences

The `recurrences` module mirrors the API's recurrence templates and the planned occurrences they
generate up to 12 months ahead. Occurrences are never paid or received on their own: each one is
confirmed when it happens, and completed or canceled occurrences are history that no recurrence
operation changes.

- **List:** `/recurrences` is a `PaginatedTable` filtered by state (active, paused, ended; active
  by default), type, and description, all kept in the URL, with the type, frequency and start and
  end dates, next occurrence, target (account or card), category, state, and amount, negative for
  expenses. The description, type, state, and amount columns support optional server sorting; the
  computed next occurrence does not.
- **Create:** the form takes the type (income or expense), the target (an account, or a card for
  expenses only), description, amount, frequency (weekly, monthly, yearly), start date, optional
  end date (on or after the start date), a category of the same kind, and notes. Selects offer
  active records only, and the default active account and card are preselected, like the
  transaction and purchase forms. Only the chosen target is sent.
- **Edit:** the type, frequency, dates, and card are fixed (end the recurrence and create a new
  one to change them), so the edit form exposes only the description, amount, category, account
  (account recurrences), and notes. It asks for the scope: planned occurrences from a date (today
  by default) or every planned occurrence. References are sent only when they changed.
- **Pause and resume:** pausing asks for confirmation first, because the API removes planned
  occurrences from today on and generates none while paused; resuming generates again from today.
- **End:** an account recurrence ends from a date (today by default) and a card recurrence from an
  invoice month (`fromInvoiceMonth`, the first day of the chosen month, the current one by
  default), or either ends entirely, which keeps planned occurrences up to today. The modal says
  that completed and canceled history and planned occurrences up to the end are kept. An ended
  recurrence can no longer be edited, paused, resumed, or ended, so its row offers only its
  occurrences; the planned ones it kept can still be confirmed, edited, or skipped.
- **Occurrences:** a modal lists one recurrence's occurrences, oldest first, with locally kept
  pagination, the current and scheduled dates, an overdue tag, the invoice month of card charges,
  the state with its completion date, and the amount. Planned ones can be confirmed (amount and
  date prefilled and editable: today as the payment or receipt date for account occurrences, the
  occurrence date as the purchase date for card charges, which confirming turns into a
  single-installment card purchase on the matching invoice), edited (amount and expected date of
  that occurrence only), or skipped after a warning, which keeps them listed as canceled. The
  scheduled date never changes. The expected date cannot move past the recurrence's end date, while
  the confirmation date records when it actually happened and may be later.
- **Investment contributions:** a recurrence of this type needs an investment, which never changes
  afterward, and a source account, and has no category or card. Lists, the occurrences modal, and
  the edit modal show the investment and tolerate the missing category. Occurrences are planned
  mandatory contributions, confirmed like any occurrence. Editing a contribution sends the amount
  only when it changed, so a change made to a single occurrence survives.
- **Saving strategy:** a monthly contribution can keep a minimum balance in the account and suggest
  what is left of the month as an additional contribution. Turning the switch off on edit sends
  `savingStrategy: null`, which clears it without changing existing movements.
- **Report:** the Print button opens a [report modal](#lists-and-forms) for
  `GET /recurrences/reports/list`, starting from the list's type and state filters. The PDF lists the
  schedule, target, next occurrence, state, and amount of each recurrence.
- **Freshness:** every recurrence mutation shows the API message and invalidates the recurrence,
  transactions, credit card, dashboard, and accounts queries, because occurrences are planned
  transactions or card charges, and confirming changes balances and invoices.

### Budgets

The `budgets` module mirrors the API's monthly budgets (`GET`, `POST`, `PUT`, and `DELETE
/budgets/:year/:month`): an optional overall limit and optional limits for expense categories. Budgets
are guidance only; the API never blocks a transaction above a limit.

- **Month:** `/budgets` uses the same month navigation as the purchases page, kept in the URL
  (`?year=2026&month=11`) and defaulting to the user's default month. Each month is independent.
- **Progress:** the page reuses the dashboard's budget card, read from `GET /dashboard` for the month,
  so its figures always match the dashboard: spending against each limit follows the spending
  perspective and counts planned expenses once. `spendingGuidance.remaining` is the overall limit
  minus the month's expenses (or the available balance when there is no overall limit), and the daily
  allowance divides it by the remaining days; a past month shows none. A user without `READ` on
  `DASHBOARD` sees only the month's limits instead (see [Financial abilities](#financial-abilities)).
- **Edit:** a form modal sets the overall limit (optional when category limits exist) and a list of
  category limits, each category at most once. Only active expense categories can be added; a
  category already in the month's budget stays selectable after being archived. Saving a month
  without a budget creates it with `POST` (needs `CREATE`); saving an existing one replaces the whole
  month with `PUT` (needs `UPDATE`). When another session created the month's budget first, the API
  answers `409`: the error is shown, the form closes, and the month reloads so it can be edited.
- **Copy previous month:** for a month without a budget, prefills the creation form with the
  previous month's limits, or says that month has none.
- **Delete:** removes the month's limits after a warning; transactions never change.
- **Freshness:** budget mutations show the API message and invalidate the budget and dashboard
  queries.

### Simulator

The `simulations` module at `/simulator` answers "what would the coming months look like if I bought
this?" without registering anything. It sends hypothetical items to `POST /simulations`, which returns
the current month and the next 12, each as it is today (`baseline`) and with the items (`simulated`).

- **Items:** up to 10 card purchases in installments, one-time or repeating expenses (from an account or
  a card), income, and investments. They live only in the page state (`useSimulatedItems`): each can be
  edited, switched off, or removed. "Restart" removes all of them at once, and so does leaving the page.
- **Month by month:** every month shows income, account expenses, card invoices, investments, what is
  left over in that month alone, and the accumulated balance, today beside simulated, with the items
  that fall in it (`Laptop 1/12`). From the `md` breakpoint the months are columns that scroll sideways;
  below it each month is a card. Without an active item only today's figures are shown. The current
  month holds only what is still planned, so it is labeled as the rest of the month.
- **Summary:** `simulationHighlights` picks the month with the least left over and the lowest accumulated
  balance, and warns about months that end negative. The current month is partial, so it is not ranked
  by what is left over. Installments billed after the last month are listed separately.
- **Record:** opens the form that registers the item (card purchase, recurrence, transaction, or
  investment contribution, chosen by `registrationOf`) already filled in through its `draft` prop. Once
  it is saved, `onCreated` removes the item from the simulation so it is not counted twice.
- **Freshness:** the query key sits under `dashboardKey`, so every mutation that refreshes the dashboard
  also refreshes the simulation.

### Investments

The `investments` module mirrors the API's investments (`/investments`), reserves, and goals. Each
has a name, a type (investment, reserve, or goal), an optional target amount, and a current value the
API derives from its movements: contributions minus withdrawals plus valuation adjustments.

- **List:** `/investments` is a `PaginatedTable` filtered by type and status (active by default)
  showing each investment's value and, when it has a target, a progress bar with what is left. The
  bar stops at 100% while the label shows the real percentage. The name, type, and status columns
  support optional server sorting; the type follows the API's stored order (investment, reserve,
  goal), and the computed value and progress do not sort.
- **Edit:** a form modal creates or edits the name, type, and target; a cleared target is sent as
  `null`. The status switch archives or restores an investment, and delete works only while it has
  no movements and no active or paused recurrence (the API explains otherwise and asks the user to
  end the recurrence first). Archiving one with planned movements first opens a dialog with their
  count and total. Keeping movements pauses contribution recurrences; canceling movements ends them.
  Reactivating an investment never restarts its recurrences. A paused recurrence must be resumed
  explicitly; an ended recurrence remains ended. Completed history and canceled dates are preserved.
- **Contribute and withdraw:** a form modal posts `POST /investments/:uuid/movements` with the
  account (the default account preselected), amount, date (today by default), and state (completed
  by default, or planned). A contribution moves money from the account into the investment and a
  withdrawal moves it back; neither is income or an expense, and the API refuses a withdrawal larger
  than the current value. A contribution to an investment with an active contribution recurrence
  prefills the amount with that recurrence's recorded amount (the one with the nearest next
  occurrence when there are several), which stays editable and never replaces an amount the user
  typed. Withdrawals are never prefilled, and without `READ` on `RECURRENCE` the recurrences are not
  requested and nothing is prefilled.
- **Recurring contributions:** the investments page links to the recurrences page filtered to
  investment contributions, where they are configured (see [Recurrences](#recurrences)). The history
  tags every contribution as one-time, mandatory, or additional.
- **From the dashboard:** the investments card opens a one-time contribution form with the same
  fields and rules plus the investment (`InvestmentContributionModal`), offering only active
  investments and active accounts; each row's action preselects its investment. Choosing an
  investment prefills its recurring amount the same way while the user has not typed an amount.
- **Update value:** a form modal posts `POST /investments/:uuid/valuations` with the new market value;
  only the investment changes, never an account balance.
- **History:** `/investments/:uuid/movements` lists every movement, newest first, with the signed
  amount, account, and state. The date, type, amount, and state columns support optional server
  sorting, kept in the URL like the other listings. A planned movement can be confirmed and any movement not yet canceled
  can be canceled; movements are never edited or deleted, so the history stays traceable. An
  archived investment accepts no new movements but keeps its history, and its planned movements can
  still be confirmed or canceled here.
- **Report:** the Print button opens a [report modal](#lists-and-forms) for
  `GET /investments/reports/list`, starting from the list's type filter, with whether to print archived
  investments, checked unless the list is filtered to active ones. The PDF lists contributed,
  withdrawn, current, and target values with the progress.
- **Freshness:** investment mutations show the API message and invalidate the investment, dashboard,
  and accounts queries, because contributions and withdrawals change account balances.

### Financial settings

`/settings` saves the spending perspective (purchase date or invoice month), the dashboard's
default month (current or next), the available balance of upcoming months (cumulative, carrying over
what earlier months leave, or isolated month, counting only each month's own figures; the current
month always starts from the real balance), and, for each dashboard card in turn, whether it opens visible or
hidden (collapsed to its title) as soon as they change. Each card's name sits beside its visible or
hidden options; the cards stack in one column on small screens and fill two columns side by side from
the `md` breakpoint (three from `xxl`), separated by vertical dividers, so the options stay close to their names. Changing one card sends the whole
`collapsedDashboardCards` list, which replaces the saved one. Its transaction categories panel is a `PaginatedTable`
filtered by kind and status with the shared list filters (expense and active by default), with
filters, page, and size kept in the URL. Categories follow the API order (stored name), so global
names translated into another language may not be alphabetical. The name, scope, and status columns
support optional server sorting; ascending scope lists global categories first. Global
categories are seeded by the API, translated, and read-only; personal categories can be created with
a name, kind, and color, renamed or recolored (the kind is fixed), deactivated, and deleted after
confirmation. The color picker offers preset swatches and starts from `DEFAULT_TRANSACTION_CATEGORY_COLOR`
(also for older categories without a color), so it never shows an empty transparent value; colors are
stored as uppercase hex codes.

### Users

The `users` module manages users at `/users`, behind `AbilityGuard` with `READ` on `USER`; the
Users menu entry needs the same ability.

- **List:** a paginated table of name, roles, and status, filtered by name, email, role, and status
  through the URL. The API's list items have no `email`, so email is a filter but not a column.
  Name and status columns support optional server sorting before pagination. The API also accepts
  `email` and `createdAt` as sort fields through URL parameters.
  The signed-in user's row is marked by comparing its uuid with the session user's. The status
  filter defaults to `ACTIVE` and cannot be emptied. The role filter is shown only with
  `READ` on `ROLE`.
- **Details:** a modal with the user's email, roles, status, email confirmation, and authorship.
  Details and edit request `GET /users/:uuid` on every opening, so they always show current data;
  both are disabled for inactive users, which the API does not return.
- **Create and edit:** `FormModal` forms for name, email, roles, and, on create, a password, with
  the API's limits (name up to 150 characters). Editing loads the user first, because the list has
  no email. Editing your own
  profile ends your session, as the API defines. Unchanged role assignments are omitted from the
  edit payload, preserving existing inactive roles when only profile fields change; a replacement
  role set must satisfy the API's active-role rules.
- **Change requests:** editing a different admin answers `409` (`AdminChangeApprovalRequiredError`).
  The API's error body has no machine-readable code, so the modal treats a `409` on a user who
  holds `ADMIN` and is not the session user as that error: it opens a warning dialog with the API
  message and an offer to send the changes as a change request. Confirming posts the form's
  partial body to `POST /users/:uuid/change-requests` (`UPDATE` + `READ` on `USER`, like edit),
  closes the edit modal, and confirms with a success message; cancelling returns to the edit
  modal with the typed values. Any other error opens the error dialog.
- **Manual email verification:** with `READ` and `UPDATE` on `USER`, active users whose
  `emailConfirmedAt` is null have a verification button. Admin targets also require an active
  `ADMIN` role on the signed-in user. The button loads current details and asks the operator to
  confirm the displayed address before calling `PUT /users/:uuid/email-confirmation` with
  `{ email }`. The API rejects a changed address with `409`, so the operator must review it again.
  Success shows the API message and refreshes users queries; failures open the error dialog.
- **Report:** the Print button opens a [report modal](#lists-and-forms) that generates the PDF of
  `GET /users/reports/list` and opens it in a new tab. Every filter is optional: the creation
  period, up to 100 users, and whether to print inactive users. The users select lists inactive
  users only while that box is checked, and unchecking it removes the inactive ones already
  selected. The request sends the browser's time zone, which the API uses for the period and the
  printed dates, and repeats the `userUuids` key for each user, the array format the API reads
  (`paramsSerializer: { indexes: null }`). The project name printed on the report is the API's
  `APP_NAME`, which must match `VITE_APP_NAME`.
- **Status and delete:** a switch activates or deactivates a user, and delete asks for
  confirmation. A delete that empties the last page moves to the previous one.
- **Feedback:** every mutation shows the API's success message and refetches the users queries;
  failed saves, status changes, deletes, and user loads open the error dialog.

The report needs only the page's `READ`; create needs `CREATE`, edit and the status switch `UPDATE`,
and delete `DELETE` on `USER`; actions without the ability are hidden.

### Account

`/account` lets every signed-in user change their own name and email through `PATCH /users/me`
and their own password through `PATCH /users/me/password`, which need no ability, and shows their
access read-only. No page changes another user's password; the API has no route for it.

- **Form:** name and email with the users form limits. Save is enabled only when a value changed;
  emails are compared trimmed and case-insensitively, as the API normalizes them. The current
  password field appears only when the email changes, because the API requires it then (`422`
  when missing, `403` when wrong) and ignores it otherwise. A failed save opens the error dialog.
- **Ending the session:** every successful update ends all of the user's sessions and clears the
  auth cookies, as the API defines. On success, the mutation drops the CSRF token and calls
  `clearSession`, so `AuthGuard` sends the user to the login page (returning to `/account` after
  sign-in). A notification that stays until closed says that every session ended and, after an
  email change, that the new address must be confirmed before signing in; a login rejected for
  that links to the resend-confirmation page. The notification is rendered by the
  application-level Ant Design `App`, so it survives the redirect.
- **Password:** below the profile form, a separate form asks for the current password, the new
  password, and its confirmation, with the login and reset limits (current password up to 128
  characters, new password 8–128 with the strength rule) and a mismatch check on the confirmation.
  The body sends only `currentPassword` and `newPassword`. A wrong current password is a `403` with an unchanged CSRF
  token, so the HTTP client does not replay it; it opens the error dialog and keeps the session and
  the typed values.
- **Ending the session after a password change:** a successful change ends every session and clears
  the auth cookies, like a profile update, and is handled the same way: the mutation drops the CSRF
  token and calls `clearSession`, and an application-level notification titled with the API's
  success message says that every session ended and asks the user to sign in again.
- **Access:** the session user's roles, and their effective abilities in `AbilitySummary`. From
  the `lg` breakpoint it sits beside the profile and password forms; narrower screens stack it below.
- **Pending change requests:** an alert links to the change requests page while one is pending.

### Change requests

`/account/change-requests` is the API's default `MAIL_USER_CHANGE_REQUEST_PATH`, the page the
change request email links to. It lists `GET /users/me/change-requests` and lets the session user
decide each request. Only admins receive change requests, and the API answers `403` to a caller
without `ADMIN` (whatever the role's status), so `AdminGuard` (authorization module) shows the
forbidden page, naming the Administrator role as the required access, unless the session user holds `ADMIN`, and the list query runs only for them. The
list is not paginated; the API keeps at most one pending request per user, so the header and
account page read the same query for the pending count.

- **Diff:** each request is a card with the requester (or "a removed user" when the API sends no
  name), the request and expiry dates, and a table of name, email, and roles with the values when
  the request was made (`current`) next to the requested ones. Dates use the selected language's
  numeric date format with a four-digit year and short time (hour and minute). Changed fields are
  tagged; emails are compared like the account form, roles by uuid.
- **Decisions:** approve and reject each ask for confirmation first.
  `POST /users/me/change-requests/:uuid/approve` applies the change and ends every session of the
  user, so on success the mutation drops the CSRF token and calls `clearSession`, and an
  application-level notification says the request was approved, every session ended, and, after an
  email change, that the new address must be confirmed, as on the account page. Reject keeps the
  session, shows the API's success message, and refetches the list.
- **Errors:** a failed decision opens the error dialog with the API message and refetches the
  list. This covers a stale request (`409 UserChangeRequestStaleError`: the profile changed after
  the request was made) and one that is no longer pending.

### Roles

`/roles` lists the roles' labels and statuses from `GET /roles`, behind `AbilityGuard` with `READ`
on `ROLE`; the Roles menu entry needs the same ability. Roles and abilities are a fixed catalog in
the API, so there is no create or delete, and the list is not paginated.
The role and status columns support optional server sorting using the API's `role` and `status`
fields; `createdAt` is also accepted through URL parameters. Sorted role queries have separate cache
entries so selectors keep the default role order. Role updates invalidate every list variant.

- **Grid:** opening a role shows a modal with a subjects × actions grid of checkboxes, grouped like
  `AbilitySummary`; labels use the API when supplied and otherwise the same fallback labels.
  Checked cells are the role's grants from `GET /roles/:uuid`, requested on every opening. The cells
  come from the ability catalog, `GET /abilities`, which needs `READ` on `ABILITY`. Only pairs returned by the API are
  selectable; the grid derives subjects and action columns from that response. Without catalog
  access, the modal shows only the role's actual grants read-only and explains the limitation.
  A failed catalog request is shown as an error, without a fabricated fallback.
  An inactive role cannot be opened, because the API answers `409` for it.
- **Editing:** with `UPDATE` and `READ` on `ROLE` and `READ` on `ABILITY`, the grid is editable, and
  save sends the full selection to `PATCH /roles/:uuid/abilities`, which replaces the grant set
  (`[]` revokes every grant). Save is enabled only when the selection differs from the grants. On success, the modal
  closes, the API's success message is shown, and the roles queries refetch. When the session user
  holds the role, their abilities refetch too, so the menu and guards follow. The API keeps
  sessions open here. A failed save opens the error dialog above the grid; the error body has no
  machine-readable code, so the frontend does not tell its `403`s or `409`s apart.
- **Read-only:** without `UPDATE` on `ROLE` the grid is disabled and has no save button. `ADMIN`'s
  grants are immutable (the API answers `403` whoever calls), so its grid is always read-only, with
  a note explaining why.

### Routing

Pages and the protected main layout load through the route `lazy` option. Public authentication
pages skip the main layout and its exclusive dependencies. Guards and the authentication layout
load with the application shell. Vite chooses shared dependency chunks from the import graph
without manual vendor groups.

### Theme

The Ant Design theme (`src/core/config/theme.config.ts`) is monochrome, with a light and a dark
mode built from the same token mapping:

- **Light:** black for primary actions, links, and info states on a white background, with light
  grays for selected, hover, and border states.
- **Dark:** Ant Design's dark algorithm with a near-white primary (the algorithm softens the white
  seed to `#dcdcdc`) on a black background, with dark grays for selected, hover, and border states.
  Content drawn on primary fills (primary button text, checkbox and radio marks, switch handles,
  selected date cells, active step icons) is black so it stays readable.

Success, warning, and error keep their default colors in both modes so status stays recognizable.
Secondary typography and description labels use a stronger tertiary text token so normal-sized
text meets a 4.5:1 contrast ratio on the neutral page, card, overlay, and selection backgrounds.
Form validation uses stronger error foregrounds without changing the global status colors or
danger button fills.
`useThemeMode()` (`src/core/theme/`) resolves the mode: the user's choice when there is one,
otherwise the operating system's `prefers-color-scheme`, followed live. Signed-in pages switch
between light and dark from a button at the bottom of the `MainLayout` sidebar (and the navigation
drawer on small screens); the authentication pages keep `ThemeToggle`, a floating button rendered by
`AuthLayout`. Both call `setThemeMode`, which stores the choice in `localStorage` (`theme-mode`) so
it survives reloads and applies to other open tabs. `AppProviders` also sets the document's `color-scheme` and background
to match the mode. Style components through theme tokens instead of hardcoded colors.

### Branding

`BrandLogo` (`src/core/branding/brand-logo.tsx`) displays the wallet symbol and Spend Track
wordmark in the authentication card, expanded sidebar, and mobile navigation drawer. The collapsed
sidebar uses only the symbol: a wallet with green, amber, and red cards fanned out of it and a gold
coin on its clasp. The logo is the one colored element of the otherwise monochrome interface. The
transparent SVG assets in `public/logo.svg` and `public/logo-icon.svg` have dark-mode counterparts
(`-white`) that turn the wallet and wordmark white and keep the card and coin colors; `BrandLogo`
follows `useThemeMode()` and uses `VITE_APP_NAME` as the accessible image name. The artwork is fixed
to Spend Track; the environment name does not change the SVG wordmark. `VITE_APP_NAME` also
supplies the installed PWA's name and short name.

### Application version

`appVersion` (`src/core/config/app-version.ts`) is the `version` field of `package.json`, which Vite
injects at build time as `__APP_VERSION__` (declared in `src/core/config/build-constants.d.ts`).
`AppVersion` (`src/core/layout/app-version.tsx`) shows it to every visitor below the
`AuthLayout` card and to every signed-in user at the bottom of the expanded `MainLayout` sidebar and
the navigation drawer; the collapsed rail hides it. Bump `package.json` to change the shown version.

### Progressive web app

`vite-plugin-pwa` turns the application into an installable app, in builds and in development.

- **Development:** `npm run dev` registers a development service worker (`devOptions.enabled`),
  generated into the ignored `dev-dist/` folder, and serves the manifest and generated icons, so
  installation, registration, and the update prompt can be tried without a build. It precaches
  only `index.html` for `/`, so offline loading works only in builds. `devOptions.suppressWarnings`
  replaces the build's glob patterns, which match nothing in `dev-dist/`, with an empty
  `suppress-warnings.js`, so Workbox does not warn about them. The worker stays registered for the
  dev server's origin; unregister it in the browser's developer tools before serving another
  project from the same port.
- **Manifest:** generated from `VITE_APP_NAME` (`name` and `short_name`, so launchers label the
  installed app with the full name), with `display: standalone`, `lang: pt-BR`, and white theme and background colors.
  `index.html` declares a white or black `theme-color` per `prefers-color-scheme`.
- **Icons:** `public/favicon.svg` contains the wallet symbol and is the only source image.
  `@vite-pwa/assets-generator` (`minimal-2023` preset) generates the favicon, PWA, maskable, and
  Apple touch icons, served by the dev server and written by the build, which also injects their
  `<link>` tags into `index.html`. Replace the SVG to rebrand; the generated PNGs are not committed.
- **Caching:** the Workbox service worker precaches the built application shell (scripts, styles,
  HTML, icons, fonts) and answers navigations with `index.html`, except paths under `/api`. It has
  no runtime caching: API requests always reach the network, so authenticated data, cookies, and
  CSRF tokens never land in a cache.
- **Updates:** registration uses the `prompt` strategy. When a new build is waiting, `UpdatePrompt`
  (mounted in `AppProviders`) opens a notification whose Reload button activates the new service
  worker and reloads every open tab; closing the notification keeps the current version until the
  next visit.
- **Offline:** `OfflineAlert` shows a warning banner while `navigator.onLine` is false, in the main
  layout, the authentication layout, and the route error page. The shell loads offline, but every
  page needs the API, so an offline start shows the route error page under the banner. There is no
  offline data or queued mutations.
- **Touch zoom:** `src/index.css` sets `touch-action: manipulation` on `html`, so double-tapping
  does not zoom. iOS zooms in when a focused field's text is smaller than 16px, and Ant Design uses
  14px, so while `useCoarsePointer` (`src/core/theme/use-coarse-pointer.ts`) matches
  `(pointer: coarse)`, `AppProviders` uses `touchThemeConfigs`: the theme with 16px text in `Input`
  (including `TextArea` and `Password`), `InputNumber`, `DatePicker`, and `Select` (including its
  options). `Select` sizes its padding from the global text height, so its `lineHeight` is
  lowered to keep that height and the control stays 32px tall. Add the matching component token there when another field
  component is used. Pinch-to-zoom stays available; the viewport does not set `maximum-scale` or
  `user-scalable`.

Tests never load the service worker: Vitest aliases `virtual:pwa-register/react` to
`src/test/pwa-register.ts`, which reports no waiting update.

### Localization

The initial language is the user's stored choice, when there is one, otherwise the first supported
match in `navigator.languages` (exact tag, then primary subtag, for example `pt-PT` → `pt-BR`),
falling back to `pt-BR`. `LanguageSwitcher`, shown in the main layout header and on the
authentication pages, stores the choice in `localStorage` (`language`) and invalidates every
query, so data the API localized (labels and messages) is fetched again in the new language. Other
open tabs follow the choice: `useLanguageSync`, mounted in `AppProviders`, listens for the `storage`
event on that key and applies the same change. A language change also updates
`<html lang>`, Ant Design, Day.js, and Zod error messages. Translation keys are type-checked against
`pt-BR.json`, and `en.json` must provide every key.
