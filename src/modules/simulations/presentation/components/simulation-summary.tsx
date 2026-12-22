import { Alert, Card, Col, Flex, Row, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { formatMonthLabel, monthRefOfDate } from '@/shared/date/month-ref';
import { formatMoney } from '@/shared/money/money';
import { MoneyText } from '@/shared/money/money-text';
import { simulationHighlights } from '../../domain/simulation-highlights';
import type {
  SimulatedMonth,
  Simulation,
} from '../../domain/simulation.schema';

interface SimulationSummaryProps {
  simulation: Simulation;
  comparing: boolean;
}

interface HighlightCardProps {
  title: string;
  month: SimulatedMonth;
  figure: 'result' | 'closing';
  comparing: boolean;
}

const useMonthLabel = () => {
  const { i18n } = useTranslation();

  return (month: string) =>
    formatMonthLabel(monthRefOfDate(month), i18n.language);
};

const HighlightCard = ({
  title,
  month,
  figure,
  comparing,
}: HighlightCardProps) => {
  const { t, i18n } = useTranslation();
  const monthLabel = useMonthLabel();

  return (
    <Card style={{ height: '100%' }}>
      <Flex vertical gap={4}>
        <Typography.Text type="secondary">{title}</Typography.Text>
        <Typography.Title level={3} style={{ margin: 0 }}>
          <MoneyText
            amount={month.simulated[figure]}
            aria-label={title}
            style={{ fontSize: 'inherit' }}
          />
        </Typography.Title>
        <Typography.Text>{monthLabel(month.month)}</Typography.Text>
        {comparing && (
          <Typography.Text type="secondary">
            {t('simulations.summary.without', {
              amount: formatMoney(month.baseline[figure], i18n.language),
            })}
          </Typography.Text>
        )}
      </Flex>
    </Card>
  );
};

export const SimulationSummary = ({
  simulation,
  comparing,
}: SimulationSummaryProps) => {
  const { t, i18n } = useTranslation();
  const monthLabel = useMonthLabel();
  const { months, remainingInstallments } = simulation;
  const { tightest, lowestBalance, negativeResults, firstNegativeBalance } =
    simulationHighlights(months);

  return (
    <Flex vertical gap="middle">
      {firstNegativeBalance && (
        <Alert
          type="error"
          showIcon
          title={t('simulations.summary.negativeBalance', {
            month: monthLabel(firstNegativeBalance.month),
            amount: formatMoney(
              firstNegativeBalance.simulated.closing,
              i18n.language,
            ),
          })}
        />
      )}
      {negativeResults.length > 0 && (
        <Alert
          type="warning"
          showIcon
          title={t('simulations.summary.negativeResults', {
            count: negativeResults.length,
            month: monthLabel(negativeResults[0].month),
          })}
        />
      )}
      <Row gutter={[16, 16]} align="stretch">
        <Col xs={24} sm={12}>
          <HighlightCard
            title={t('simulations.summary.tightest')}
            month={tightest}
            figure="result"
            comparing={comparing}
          />
        </Col>
        <Col xs={24} sm={12}>
          <HighlightCard
            title={t('simulations.summary.lowestBalance')}
            month={lowestBalance}
            figure="closing"
            comparing={comparing}
          />
        </Col>
      </Row>
      {remainingInstallments.map((remaining, index) => (
        <Alert
          key={index}
          type="info"
          showIcon
          title={t('simulations.summary.remainingInstallments', {
            count: remaining.installments,
            description: remaining.description,
            month: monthLabel(months[months.length - 1].month),
            amount: formatMoney(remaining.amount, i18n.language),
          })}
        />
      ))}
    </Flex>
  );
};
