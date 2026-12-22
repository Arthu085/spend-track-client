import {
  Card,
  ConfigProvider,
  Flex,
  Grid,
  Table,
  type TableColumnsType,
  theme,
  Typography,
} from 'antd';
import { useTranslation } from 'react-i18next';
import { formatMonthLabel, monthRefOfDate } from '@/shared/date/month-ref';
import { moneyToCents } from '@/shared/money/money';
import { MoneyText } from '@/shared/money/money-text';
import type {
  MonthFigures,
  SimulatedEntry,
  SimulatedMonth,
} from '../../domain/simulation.schema';

type Scenario = 'baseline' | 'simulated';
type Figure = Exclude<keyof MonthFigures, 'opening'>;

interface MonthComparisonProps {
  months: readonly SimulatedMonth[];
  comparing: boolean;
}

const figures: readonly Figure[] = [
  'income',
  'expenses',
  'creditCards',
  'investments',
  'transfers',
  'result',
  'closing',
];

const shownFigures = (months: readonly SimulatedMonth[]) =>
  figures.filter(
    (figure) =>
      figure !== 'transfers' ||
      months.some(({ baseline }) => moneyToCents(baseline.transfers) !== 0),
  );

const useMonthTitle = (firstMonth: string) => {
  const { t, i18n } = useTranslation();

  return (month: string) => {
    const label = formatMonthLabel(monthRefOfDate(month), i18n.language);

    return month === firstMonth
      ? t('simulations.comparison.restOfMonth', { month: label })
      : label;
  };
};

const FigureLabel = ({ figure }: { figure: Figure }) => {
  const { t } = useTranslation();

  return (
    <Typography.Text
      strong={figure === 'result'}
      type={figure === 'closing' ? 'secondary' : undefined}
    >
      {t(`simulations.figures.${figure}`)}
    </Typography.Text>
  );
};

interface FigureAmountProps {
  month: SimulatedMonth;
  figure: Figure;
  scenario: Scenario;
}

const FigureAmount = ({ month, figure, scenario }: FigureAmountProps) => {
  const amount = month[scenario][figure];
  const changed = scenario === 'simulated' && amount !== month.baseline[figure];

  return (
    <MoneyText
      amount={amount}
      strong={changed || figure === 'result'}
      type={figure === 'closing' && !changed ? 'secondary' : undefined}
      style={{ whiteSpace: 'nowrap' }}
    />
  );
};

const EntryList = ({ entries }: { entries: readonly SimulatedEntry[] }) => {
  const { t } = useTranslation();

  const labelOf = ({
    description,
    installment,
    occurrences,
  }: SimulatedEntry) => {
    if (installment) {
      return `${description} ${installment.number}/${installment.count}`;
    }

    return occurrences > 1
      ? t('simulations.comparison.repeated', {
          description,
          count: occurrences,
        })
      : description;
  };

  return entries.length === 0 ? (
    <Typography.Text type="secondary">—</Typography.Text>
  ) : (
    <Flex
      vertical
      component="ul"
      style={{ margin: 0, padding: 0, listStyle: 'none' }}
    >
      {entries.map((entry, index) => (
        <Flex key={index} component="li" justify="space-between" gap="small">
          <Typography.Text style={{ overflowWrap: 'anywhere' }}>
            {labelOf(entry)}
          </Typography.Text>
          <MoneyText amount={entry.amount} style={{ whiteSpace: 'nowrap' }} />
        </Flex>
      ))}
    </Flex>
  );
};

const scenariosOf = (comparing: boolean): readonly Scenario[] =>
  comparing ? ['baseline', 'simulated'] : ['baseline'];

const MonthCard = ({
  month,
  title,
  rows,
  comparing,
}: {
  month: SimulatedMonth;
  title: string;
  rows: readonly Figure[];
  comparing: boolean;
}) => {
  const { t } = useTranslation();

  const columns: TableColumnsType<{ figure: Figure }> = [
    {
      key: 'figure',
      render: (_, { figure }) => <FigureLabel figure={figure} />,
    },
    ...scenariosOf(comparing).map((scenario) => ({
      key: scenario,
      title: t(`simulations.scenarios.${scenario}`),
      align: 'right' as const,
      render: (_: unknown, { figure }: { figure: Figure }) => (
        <FigureAmount month={month} figure={figure} scenario={scenario} />
      ),
    })),
  ];

  return (
    <Card size="small" title={title}>
      <Flex vertical gap="small">
        <Table
          rowKey="figure"
          size="small"
          pagination={false}
          showHeader={comparing}
          columns={columns}
          dataSource={rows.map((figure) => ({ figure }))}
        />
        {month.entries.length > 0 && <EntryList entries={month.entries} />}
      </Flex>
    </Card>
  );
};

type ComparisonRow = { key: Figure | 'entries' };

const MonthTable = ({ months, comparing }: MonthComparisonProps) => {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const monthTitle = useMonthTitle(months[0].month);

  const divider = {
    borderInlineStart: `${token.lineWidth}px ${token.lineType} ${token.colorBorder}`,
  };

  const scenarioColumn = (month: SimulatedMonth, scenario: Scenario) => ({
    key: `${month.month}-${scenario}`,
    title: t(`simulations.scenarios.${scenario}`),
    align: 'right' as const,
    onHeaderCell: () => ({
      style: scenario === 'baseline' ? divider : undefined,
    }),
    onCell: ({ key }: ComparisonRow) => ({
      colSpan: key === 'entries' ? (scenario === 'baseline' ? 2 : 0) : 1,
      style: scenario === 'baseline' ? divider : undefined,
    }),
    render: (_: unknown, { key }: ComparisonRow) =>
      key === 'entries' ? (
        <EntryList entries={month.entries} />
      ) : (
        <FigureAmount month={month} figure={key} scenario={scenario} />
      ),
  });

  const columns: TableColumnsType<ComparisonRow> = [
    {
      key: 'figure',
      fixed: 'start',
      render: (_, { key }) =>
        key === 'entries' ? (
          <Typography.Text>{t('simulations.figures.entries')}</Typography.Text>
        ) : (
          <FigureLabel figure={key} />
        ),
    },
    ...months.map((month) =>
      comparing
        ? {
            key: month.month,
            title: monthTitle(month.month),
            onHeaderCell: () => ({ style: divider }),
            children: scenariosOf(true).map((scenario) =>
              scenarioColumn(month, scenario),
            ),
          }
        : {
            ...scenarioColumn(month, 'baseline'),
            title: monthTitle(month.month),
          },
    ),
  ];

  const rows: ComparisonRow[] = [
    ...shownFigures(months).map((key) => ({ key })),
    ...(comparing ? [{ key: 'entries' as const }] : []),
  ];

  return (
    <ConfigProvider
      theme={{
        components: { Table: { cellPaddingInlineSM: token.paddingMD } },
      }}
    >
      <Table<ComparisonRow>
        rowKey="key"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 'max-content' }}
      />
    </ConfigProvider>
  );
};

export const MonthComparison = ({
  months,
  comparing,
}: MonthComparisonProps) => {
  const { t } = useTranslation();
  const { md } = Grid.useBreakpoint();
  const monthTitle = useMonthTitle(months[0].month);

  if (md) {
    return (
      <Card title={t('simulations.comparison.title')}>
        <MonthTable months={months} comparing={comparing} />
      </Card>
    );
  }

  return (
    <Flex vertical gap="middle">
      {months.map((month) => (
        <MonthCard
          key={month.month}
          month={month}
          title={monthTitle(month.month)}
          rows={shownFigures(months)}
          comparing={comparing}
        />
      ))}
    </Flex>
  );
};
