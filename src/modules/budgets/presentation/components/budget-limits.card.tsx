import { Badge, Card, Empty, Flex, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MoneyText } from '@/shared/money/money-text';
import { type Budget, hasBudget } from '../../domain/budget.schema';

interface LimitLineProps {
  label: ReactNode;
  limit: string;
}

const LimitLine = ({ label, limit }: LimitLineProps) => (
  <Flex justify="space-between" gap="middle" wrap>
    {label}
    <MoneyText amount={limit} />
  </Flex>
);

export const BudgetLimitsCard = ({ budget }: { budget: Budget }) => {
  const { t } = useTranslation();

  return (
    <Card title={t('dashboard.budget.limitsTitle')}>
      {hasBudget(budget) ? (
        <Flex vertical gap="small">
          {budget.totalLimit && (
            <LimitLine
              label={
                <Typography.Text strong>
                  {t('dashboard.budget.overall')}
                </Typography.Text>
              }
              limit={budget.totalLimit}
            />
          )}
          {budget.categoryLimits.map(({ category, limit }) => (
            <LimitLine
              key={category.uuid}
              label={
                <Badge
                  color={category.color ?? undefined}
                  text={category.name}
                />
              }
              limit={limit}
            />
          ))}
        </Flex>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={t('dashboard.budget.empty')}
        />
      )}
    </Card>
  );
};
