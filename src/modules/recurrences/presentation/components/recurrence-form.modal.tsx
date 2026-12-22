import { Alert, Col, DatePicker, Form, Input, Radio, Row, Select } from 'antd';
import dayjs from 'dayjs';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '@/modules/authorization/infra/abilities.queries';
import {
  accountQuery,
  accountReferencesQuery,
  useAccounts,
} from '@/modules/accounts/infra/accounts.queries';
import {
  creditCardQuery,
  creditCardReferencesQuery,
  useCreditCards,
} from '@/modules/credit-cards/infra/credit-cards.queries';
import {
  investmentQuery,
  investmentReferencesQuery,
} from '@/modules/investments/infra/investments.queries';
import { requiredUuidSchema } from '@/modules/transactions/domain/transaction-form.schemas';
import { dateInputFormat, todayDateOnly } from '@/shared/date/date-only';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { FormModal } from '@/shared/forms/form-modal';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { zodRule } from '@/shared/forms/zod-rule';
import { MAX_PAGE_SIZE } from '@/shared/list/use-list-params';
import { MoneyInput } from '@/shared/money/money-input';
import {
  type RecurrenceForm,
  recurrenceFormSchema,
  type RecurrenceTarget,
  recurrenceTargetSchema,
  toCreateRecurrencePayload,
} from '../../domain/recurrence-form.schemas';
import {
  type RecurrenceFrequency,
  recurrenceFrequencySchema,
  type RecurrenceType,
  recurrenceTypeSchema,
} from '../../domain/recurrence.schema';
import { useCreateRecurrence } from '../../infra/recurrences.queries';
import { RecurrenceCategoryField } from './recurrence-category-field';
import { SavingStrategyFields } from './saving-strategy-fields';

interface RecurrenceFormModalProps {
  open: boolean;
  draft?: Partial<RecurrenceForm>;
  onCreated?: () => void;
  onClose: () => void;
}

const HALF_WIDTH = { xs: 24, sm: 12 } as const;
const MODAL_WIDTH = 720;

const useDefaultReference = (
  field: 'accountUuid' | 'creditCardUuid',
  defaultUuid: string | undefined,
) => {
  const form = Form.useFormInstance<RecurrenceForm>();

  useEffect(() => {
    if (
      defaultUuid &&
      !form.getFieldValue(field) &&
      !form.isFieldTouched(field)
    ) {
      form.setFieldValue(field, defaultUuid);
    }
  }, [form, field, defaultUuid]);
};

const InvestmentField = () => {
  const { t } = useTranslation();
  const form = Form.useFormInstance<RecurrenceForm>();
  const autoDescription = useRef<string>(undefined);

  const fillDescription = (name: string) => {
    const description: unknown = form.getFieldValue('description');
    const isBlank = typeof description !== 'string' || !description.trim();

    if (isBlank || description === autoDescription.current) {
      form.setFieldValue('description', name);
      autoDescription.current = name;
    }
  };

  return (
    <Form.Item
      name="investmentUuid"
      label={t('recurrences.fields.investment')}
      extra={t('recurrences.hints.investmentFixed')}
      rules={[zodRule(requiredUuidSchema)]}
    >
      <ReferenceSelect
        listQuery={(name) =>
          investmentReferencesQuery({ status: 'ACTIVE', name })
        }
        detailQuery={investmentQuery}
        onSelect={(_uuid, { label }) => fillDescription(label)}
      />
    </Form.Item>
  );
};

const RecurrenceFields = () => {
  const { t, i18n } = useTranslation();
  const form = Form.useFormInstance<RecurrenceForm>();
  const type = Form.useWatch<RecurrenceType | undefined>('type') ?? 'EXPENSE';
  const target =
    Form.useWatch<RecurrenceTarget | undefined>('target') ?? 'ACCOUNT';
  const can = useCan();
  const canChargeCards = can('READ', 'CREDIT_CARD');
  const { data: accounts } = useAccounts({
    status: 'ACTIVE',
    limit: MAX_PAGE_SIZE,
  });
  const { data: cards } = useCreditCards(
    { status: 'ACTIVE', limit: MAX_PAGE_SIZE },
    { enabled: canChargeCards },
  );
  const frequency = Form.useWatch<RecurrenceFrequency | undefined>('frequency');
  const { shape } = recurrenceFormSchema;
  const dateFormat = dateInputFormat(i18n.language);
  const chargesCard = type === 'EXPENSE' && target === 'CREDIT_CARD';
  const contributes = type === 'INVESTMENT_CONTRIBUTION';

  useDefaultReference(
    'accountUuid',
    accounts?.data.find(({ isDefault }) => isDefault)?.uuid,
  );
  useDefaultReference(
    'creditCardUuid',
    cards?.data.find(({ isDefault }) => isDefault)?.uuid,
  );

  const changeType = () => {
    form.setFieldsValue({
      categoryUuid: undefined,
      investmentUuid: undefined,
      target: 'ACCOUNT',
    });
  };

  return (
    <>
      <Form.Item
        name="type"
        label={t('recurrences.fields.type')}
        rules={[zodRule(shape.type)]}
      >
        <Radio.Group
          optionType="button"
          buttonStyle="solid"
          onChange={changeType}
          options={recurrenceTypeSchema.options
            .filter(
              (option) =>
                option !== 'INVESTMENT_CONTRIBUTION' ||
                can('READ', 'INVESTMENT'),
            )
            .map((option) => ({
              value: option,
              label: t(`recurrences.types.${option}`),
            }))}
        />
      </Form.Item>
      <Form.Item
        name="target"
        label={t('recurrences.fields.target')}
        hidden={contributes}
        extra={
          type === 'INCOME' && canChargeCards
            ? t('recurrences.hints.cardOnlyExpense')
            : null
        }
        rules={[zodRule(shape.target)]}
      >
        <Radio.Group
          options={recurrenceTargetSchema.options
            .filter((option) => option !== 'CREDIT_CARD' || canChargeCards)
            .map((option) => ({
              value: option,
              label: t(`recurrences.targets.${option}`),
              disabled: option === 'CREDIT_CARD' && type === 'INCOME',
            }))}
        />
      </Form.Item>
      <Form.Item
        name="description"
        label={t('recurrences.fields.description')}
        extra={
          contributes ? t('recurrences.hints.descriptionFromInvestment') : null
        }
        rules={[zodRule(shape.description)]}
      >
        <Input autoComplete="off" />
      </Form.Item>
      <Row gutter={16}>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name="amount"
            label={t('recurrences.fields.amount')}
            rules={[zodRule(shape.amount)]}
          >
            <MoneyInput />
          </Form.Item>
        </Col>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name="frequency"
            label={t('recurrences.fields.frequency')}
            rules={[zodRule(shape.frequency)]}
          >
            <Select
              options={recurrenceFrequencySchema.options.map((option) => ({
                value: option,
                label: t(`recurrences.frequencies.${option}`),
              }))}
            />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name="startDate"
            label={t('recurrences.fields.startDate')}
            extra={t('recurrences.hints.startDate')}
            rules={[zodRule(shape.startDate)]}
          >
            <DatePicker format={dateFormat} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name="endDate"
            label={t('recurrences.fields.endDate')}
            extra={t('recurrences.hints.endDate')}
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
            <DatePicker format={dateFormat} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col {...HALF_WIDTH}>
          {chargesCard ? (
            <Form.Item
              name="creditCardUuid"
              label={t('recurrences.fields.creditCard')}
              extra={t('recurrences.hints.cardCharges')}
              rules={[zodRule(requiredUuidSchema)]}
            >
              <ReferenceSelect
                listQuery={(name) =>
                  creditCardReferencesQuery({ status: 'ACTIVE', name })
                }
                detailQuery={creditCardQuery}
              />
            </Form.Item>
          ) : (
            <Form.Item
              name="accountUuid"
              label={
                contributes
                  ? t('recurrences.fields.sourceAccount')
                  : t(`transactions.accountLabels.${type}`)
              }
              rules={[zodRule(requiredUuidSchema)]}
            >
              <ReferenceSelect
                listQuery={(name) =>
                  accountReferencesQuery({ status: 'ACTIVE', name })
                }
                detailQuery={accountQuery}
              />
            </Form.Item>
          )}
        </Col>
        <Col {...HALF_WIDTH}>
          {contributes ? (
            <InvestmentField />
          ) : (
            <RecurrenceCategoryField kind={type} />
          )}
        </Col>
      </Row>
      {contributes && frequency === 'MONTHLY' && <SavingStrategyFields />}
      <Form.Item
        name="notes"
        label={t('recurrences.fields.notes')}
        rules={[zodRule(shape.notes)]}
      >
        <Input.TextArea rows={2} />
      </Form.Item>
    </>
  );
};

export const RecurrenceFormModal = ({
  open,
  draft,
  onCreated,
  onClose,
}: RecurrenceFormModalProps) => {
  const { t } = useTranslation();
  const { showError } = useFeedbackModal();
  const mutation = useCreateRecurrence();

  const submit = (values: RecurrenceForm) => {
    mutation.mutate(
      toCreateRecurrencePayload(recurrenceFormSchema.parse(values)),
      {
        onSuccess: () => {
          onCreated?.();
          onClose();
        },
        onError: showError,
      },
    );
  };

  return (
    <FormModal<RecurrenceForm>
      open={open}
      title={t('recurrences.create.title')}
      initialValues={{
        type: 'EXPENSE',
        target: 'ACCOUNT',
        frequency: 'MONTHLY',
        startDate: dayjs(todayDateOnly()),
        ...draft,
      }}
      submitting={mutation.isPending}
      width={MODAL_WIDTH}
      onSubmit={submit}
      onCancel={onClose}
    >
      <Alert
        type="info"
        showIcon
        title={t('recurrences.hints.planned')}
        style={{ marginBottom: 16 }}
      />
      <RecurrenceFields />
    </FormModal>
  );
};
