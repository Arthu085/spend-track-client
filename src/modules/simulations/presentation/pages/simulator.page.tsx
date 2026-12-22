import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Flex, Skeleton, theme, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { getApiErrorMessage } from '@/core/http/api-error';
import { useModalTarget } from '@/shared/forms/use-modal-target';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { SIMULATION_MAX_ITEMS } from '../../domain/simulated-item-form.schemas';
import { useSimulation } from '../../infra/simulations.queries';
import { MonthComparison } from '../components/month-comparison';
import { RegisterItemModal } from '../components/register-item.modal';
import { SimulatedItemFormModal } from '../components/simulated-item-form.modal';
import { SimulatedItemsCard } from '../components/simulated-items.card';
import { SimulationSummary } from '../components/simulation-summary';
import {
  type SimulatedItemEntry,
  useSimulatedItems,
} from '../components/use-simulated-items';

export const SimulatorPage = () => {
  const { t } = useTranslation();
  const { token } = theme.useToken();
  const { entries, activeItems, add, update, toggle, remove } =
    useSimulatedItems();
  const itemForm = useModalTarget<SimulatedItemEntry>();
  const registration = useModalTarget<SimulatedItemEntry>();
  const {
    data: simulation,
    error,
    isFetching,
    isPlaceholderData,
    refetch,
  } = useSimulation(activeItems);

  const comparing = Boolean(
    simulation?.months.some((month) => month.entries.length > 0),
  );

  return (
    <Flex vertical gap="large">
      <ListPageHeader
        title={t('simulations.title')}
        description={t('simulations.description')}
        primaryAction={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            disabled={entries.length >= SIMULATION_MAX_ITEMS}
            onClick={() => itemForm.show()}
          >
            {t('simulations.actions.add')}
          </Button>
        }
      />
      <SimulatedItemsCard
        entries={entries}
        onAdd={() => itemForm.show()}
        onToggle={toggle}
        onEdit={itemForm.show}
        onRegister={registration.show}
        onRemove={remove}
      />
      {error && (
        <Alert
          type="error"
          showIcon
          title={getApiErrorMessage(error)}
          action={
            <Button
              size="small"
              loading={isFetching}
              onClick={() => {
                refetch().catch(() => undefined);
              }}
            >
              {t('simulations.retry')}
            </Button>
          }
        />
      )}
      {!simulation && !error && <Skeleton active />}
      {simulation && (
        <Flex
          vertical
          gap="large"
          aria-busy={isPlaceholderData}
          style={{
            opacity: isPlaceholderData ? token.opacityLoading : 1,
            transition: `opacity ${token.motionDurationMid}`,
          }}
        >
          <SimulationSummary simulation={simulation} comparing={comparing} />
          <MonthComparison months={simulation.months} comparing={comparing} />
          <Typography.Text type="secondary">
            {t('simulations.hint')}
          </Typography.Text>
        </Flex>
      )}
      <SimulatedItemFormModal
        open={itemForm.open}
        item={itemForm.target?.item}
        onSubmit={(item) =>
          itemForm.target ? update(itemForm.target.id, item) : add(item)
        }
        onClose={itemForm.close}
      />
      {registration.target && (
        <RegisterItemModal
          open={registration.open}
          item={registration.target.item}
          onRegistered={() => {
            if (registration.target) {
              remove(registration.target);
            }
          }}
          onClose={registration.close}
        />
      )}
    </Flex>
  );
};
