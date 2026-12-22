import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { Button, Card, Empty, Flex, Switch, theme, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { IconActionButton } from '@/shared/components/icon-action-button';
import { formatDateOnly } from '@/shared/date/date-only';
import { MoneyText } from '@/shared/money/money-text';
import type { SimulatedItem } from '../../domain/simulation.schema';
import type { SimulatedItemEntry } from './use-simulated-items';
import { useCanRegister } from './use-can-register';

interface SimulatedItemsCardProps {
  entries: readonly SimulatedItemEntry[];
  onAdd: () => void;
  onToggle: (entry: SimulatedItemEntry) => void;
  onEdit: (entry: SimulatedItemEntry) => void;
  onRegister: (entry: SimulatedItemEntry) => void;
  onRemove: (entry: SimulatedItemEntry) => void;
  onRestart: () => void;
}

const ItemSchedule = ({ item }: { item: SimulatedItem }) => {
  const { t, i18n } = useTranslation();
  const start = formatDateOnly(item.startDate, i18n.language);

  const schedule = () => {
    if (item.type === 'CARD_PURCHASE') {
      return t('simulations.schedule.installments', {
        count: item.installmentCount ?? 1,
        date: start,
      });
    }

    if (!item.frequency) {
      return t('simulations.schedule.once', { date: start });
    }

    const frequency = t(`recurrences.frequencies.${item.frequency}`);

    return item.endDate
      ? t('simulations.schedule.between', {
          frequency,
          start,
          end: formatDateOnly(item.endDate, i18n.language),
        })
      : t('simulations.schedule.from', { frequency, start });
  };

  return (
    <Typography.Text type="secondary">
      {t(`simulations.types.${item.type}`)} · {schedule()}
    </Typography.Text>
  );
};

export const SimulatedItemsCard = ({
  entries,
  onAdd,
  onToggle,
  onEdit,
  onRegister,
  onRemove,
  onRestart,
}: SimulatedItemsCardProps) => {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const canRegister = useCanRegister();

  if (entries.length === 0) {
    return (
      <Card>
        <Empty description={t('simulations.items.empty')}>
          <Button icon={<PlusOutlined />} onClick={onAdd}>
            {t('simulations.items.addFirst')}
          </Button>
        </Empty>
      </Card>
    );
  }

  return (
    <Card
      title={t('simulations.items.title')}
      extra={
        <Button icon={<ReloadOutlined />} onClick={onRestart}>
          {t('simulations.actions.restart')}
        </Button>
      }
    >
      <Flex
        vertical
        component="ul"
        gap="middle"
        style={{ margin: 0, padding: 0, listStyle: 'none' }}
      >
        {entries.map((entry) => {
          const { id, item, active } = entry;
          const { description } = item;

          return (
            <Flex
              key={id}
              component="li"
              justify="space-between"
              align="center"
              gap="small"
              wrap
            >
              <Flex
                align="center"
                gap="middle"
                flex="1 1 240px"
                style={{
                  minWidth: 0,
                  opacity: active ? 1 : token.opacityLoading,
                }}
              >
                <Switch
                  size="small"
                  checked={active}
                  aria-label={t('simulations.actions.toggle', { description })}
                  onChange={() => onToggle(entry)}
                />
                <Flex
                  vertical
                  style={{ minWidth: 0, overflowWrap: 'anywhere' }}
                >
                  <span>
                    <Typography.Text strong>{description}</Typography.Text>{' '}
                    <MoneyText amount={item.amount} />
                  </span>
                  <ItemSchedule item={item} />
                </Flex>
              </Flex>
              <Flex gap="small">
                {canRegister(item) && (
                  <Button
                    icon={<CheckCircleOutlined />}
                    aria-label={t('simulations.actions.registerItem', {
                      description,
                    })}
                    onClick={() => onRegister(entry)}
                  >
                    {t('simulations.actions.register')}
                  </Button>
                )}
                <IconActionButton
                  icon={<EditOutlined />}
                  label={t('simulations.actions.edit', { description })}
                  onClick={() => onEdit(entry)}
                />
                <IconActionButton
                  danger
                  icon={<DeleteOutlined />}
                  label={t('simulations.actions.remove', { description })}
                  onClick={() => onRemove(entry)}
                />
              </Flex>
            </Flex>
          );
        })}
      </Flex>
    </Card>
  );
};
