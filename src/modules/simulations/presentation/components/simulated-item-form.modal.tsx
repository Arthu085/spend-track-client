import {
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Radio,
  Row,
  Select,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import { MAX_INSTALLMENTS } from '@/modules/credit-cards/domain/credit-card-form.schemas';
import {
  creditCardQuery,
  creditCardReferencesQuery,
  useCreditCards,
} from '@/modules/credit-cards/infra/credit-cards.queries';
import {
  type RecurrenceTarget,
  recurrenceTargetSchema,
} from '@/modules/recurrences/domain/recurrence-form.schemas';
import { dateInputFormat, todayDateOnly } from '@/shared/date/date-only';
import { FormModal } from '@/shared/forms/form-modal';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { zodRule } from '@/shared/forms/zod-rule';
import { MAX_PAGE_SIZE } from '@/shared/list/use-list-params';
import { MoneyInput } from '@/shared/money/money-input';
import {
  newSimulatedItemForm,
  type SimulatedFrequency,
  simulatedFrequencySchema,
  type SimulatedItemForm,
  simulatedItemFormSchema,
  toSimulatedItem,
  toSimulatedItemForm,
} from '../../domain/simulated-item-form.schemas';
import {
  type SimulatedItem,
  type SimulatedItemType,
  simulatedItemTypeSchema,
} from '../../domain/simulation.schema';

const HALF_WIDTH = { xs: 24, sm: 12 } as const;
const MODAL_WIDTH = 640;

const { shape } = simulatedItemFormSchema;

const isBeforeCurrentMonth = (date: Dayjs) =>
  date.isBefore(dayjs(todayDateOnly()).startOf('month'), 'day');

const CardField = () => {
  const { t } = useTranslation();
  const form = Form.useFormInstance<SimulatedItemForm>();
  const { data: cards } = useCreditCards({
    status: 'ACTIVE',
    limit: MAX_PAGE_SIZE,
  });
  const defaultCardUuid = cards?.data.find(({ isDefault }) => isDefault)?.uuid;

  useEffect(() => {
    if (
      defaultCardUuid &&
      !form.getFieldValue('creditCardUuid') &&
      !form.isFieldTouched('creditCardUuid')
    ) {
      form.setFieldValue('creditCardUuid', defaultCardUuid);
    }
  }, [form, defaultCardUuid]);

  return (
    <Form.Item
      name="creditCardUuid"
      label={t('simulations.fields.creditCard')}
      rules={[zodRule(shape.creditCardUuid)]}
    >
      <ReferenceSelect
        listQuery={(name) =>
          creditCardReferencesQuery({ status: 'ACTIVE', name })
        }
        detailQuery={creditCardQuery}
      />
    </Form.Item>
  );
};

const InstallmentsField = () => {
  const { t } = useTranslation();

  return (
    <Form.Item
      name="installmentCount"
      label={t('simulations.fields.installmentCount')}
      rules={[zodRule(shape.installmentCount)]}
    >
      <InputNumber
        min={1}
        max={MAX_INSTALLMENTS}
        precision={0}
        style={{ width: '100%' }}
      />
    </Form.Item>
  );
};

const FrequencyField = () => {
  const { t } = useTranslation();

  return (
    <Form.Item
      name="frequency"
      label={t('simulations.fields.frequency')}
      rules={[zodRule(shape.frequency)]}
    >
      <Select
        options={simulatedFrequencySchema.options.map((option) => ({
          value: option,
          label:
            option === 'ONE_TIME'
              ? t('simulations.oneTime')
              : t(`recurrences.frequencies.${option}`),
        }))}
      />
    </Form.Item>
  );
};

const EndDateField = () => {
  const { t, i18n } = useTranslation();

  return (
    <Form.Item
      name="endDate"
      label={t('simulations.fields.endDate')}
      dependencies={['startDate']}
      rules={[
        ({ getFieldValue }) => ({
          validator: (_rule, value: unknown) => {
            const startDate: unknown = getFieldValue('startDate');

            return dayjs.isDayjs(value) &&
              dayjs.isDayjs(startDate) &&
              value.isBefore(startDate, 'day')
              ? Promise.reject(
                  new Error(t('recurrences.validation.endBeforeStart')),
                )
              : Promise.resolve();
          },
        }),
      ]}
    >
      <DatePicker
        format={dateInputFormat(i18n.language)}
        style={{ width: '100%' }}
      />
    </Form.Item>
  );
};

const startDateLabel = (isPurchase: boolean, repeats: boolean) => {
  if (isPurchase) {
    return 'simulations.fields.purchaseDate';
  }

  return repeats ? 'simulations.fields.startDate' : 'simulations.fields.date';
};

const SimulatedItemFields = () => {
  const { t, i18n } = useTranslation();
  const canUseCards = useCan()('READ', 'CREDIT_CARD');
  const type = Form.useWatch<SimulatedItemType | undefined>('type');
  const target = Form.useWatch<RecurrenceTarget | undefined>('target');
  const frequency = Form.useWatch<SimulatedFrequency | undefined>('frequency');
  const isPurchase = type === 'CARD_PURCHASE';
  const isExpense = type === 'EXPENSE';
  const repeats = !isPurchase && frequency !== 'ONE_TIME';

  return (
    <>
      <Form.Item
        name="type"
        label={t('simulations.fields.type')}
        rules={[zodRule(shape.type)]}
      >
        <Radio.Group
          options={simulatedItemTypeSchema.options
            .filter((option) => option !== 'CARD_PURCHASE' || canUseCards)
            .map((option) => ({
              value: option,
              label: t(`simulations.types.${option}`),
            }))}
        />
      </Form.Item>
      <Form.Item
        name="description"
        label={t('simulations.fields.description')}
        rules={[zodRule(shape.description)]}
      >
        <Input autoComplete="off" />
      </Form.Item>
      {isExpense && canUseCards && (
        <Form.Item
          name="target"
          label={t('simulations.fields.target')}
          rules={[zodRule(shape.target)]}
        >
          <Radio.Group
            options={recurrenceTargetSchema.options.map((option) => ({
              value: option,
              label: t(`recurrences.targets.${option}`),
            }))}
          />
        </Form.Item>
      )}
      <Row gutter={16}>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name="amount"
            label={t(
              isPurchase
                ? 'simulations.fields.totalAmount'
                : 'simulations.fields.amount',
            )}
            rules={[zodRule(shape.amount)]}
          >
            <MoneyInput />
          </Form.Item>
        </Col>
        <Col {...HALF_WIDTH}>
          {isPurchase ? <InstallmentsField /> : <FrequencyField />}
        </Col>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name="startDate"
            label={t(startDateLabel(isPurchase, repeats))}
            rules={[zodRule(shape.startDate)]}
          >
            <DatePicker
              format={dateInputFormat(i18n.language)}
              disabledDate={isBeforeCurrentMonth}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Col>
        {repeats && (
          <Col {...HALF_WIDTH}>
            <EndDateField />
          </Col>
        )}
        {(isPurchase || (isExpense && target === 'CREDIT_CARD')) && (
          <Col {...HALF_WIDTH}>
            <CardField />
          </Col>
        )}
      </Row>
    </>
  );
};

interface SimulatedItemFormModalProps {
  open: boolean;
  item?: SimulatedItem;
  onSubmit: (item: SimulatedItem) => void;
  onClose: () => void;
}

export const SimulatedItemFormModal = ({
  open,
  item,
  onSubmit,
  onClose,
}: SimulatedItemFormModalProps) => {
  const { t } = useTranslation();
  const canUseCards = useCan()('READ', 'CREDIT_CARD');

  return (
    <FormModal<SimulatedItemForm>
      open={open}
      title={t(item ? 'simulations.edit.title' : 'simulations.add.title')}
      submitText={t(
        item ? 'simulations.edit.submit' : 'simulations.add.submit',
      )}
      initialValues={
        item
          ? toSimulatedItemForm(item)
          : newSimulatedItemForm(canUseCards ? 'CARD_PURCHASE' : 'EXPENSE')
      }
      submitting={false}
      width={MODAL_WIDTH}
      onSubmit={(values) => {
        onSubmit(toSimulatedItem(values));
        onClose();
      }}
      onCancel={onClose}
    >
      <SimulatedItemFields />
    </FormModal>
  );
};
