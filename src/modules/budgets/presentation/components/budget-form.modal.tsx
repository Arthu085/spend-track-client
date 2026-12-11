import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Col, Form, Row, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  transactionCategoryQuery,
  transactionCategoryReferencesQuery,
} from '@/modules/transaction-categories/infra/transaction-categories.queries';
import { IconActionButton } from '@/shared/components/icon-action-button';
import { formatMonthLabel, type MonthRef } from '@/shared/date/month-ref';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { FormModal } from '@/shared/forms/form-modal';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { zodRule } from '@/shared/forms/zod-rule';
import { MoneyInput } from '@/shared/money/money-input';
import { positiveMoneyInputSchema } from '@/shared/money/money';
import {
  type BudgetForm,
  budgetCategoryLimitFormSchema,
  toBudgetPayload,
} from '../../domain/budget-form.schemas';
import type { BudgetCategoryLimit } from '../../domain/budget.schema';
import {
  isBudgetAlreadyCreated,
  useCreateBudget,
  useUpdateBudget,
} from '../../infra/budgets.queries';

type CategoryLimitRow = Partial<
  NonNullable<BudgetForm['categoryLimits']>[number]
>;

interface BudgetFormFieldsProps {
  retained: readonly BudgetCategoryLimit[];
}

const BudgetFormFields = ({ retained }: BudgetFormFieldsProps) => {
  const { t } = useTranslation();
  const rows = Form.useWatch<CategoryLimitRow[] | undefined>('categoryLimits');
  const { shape } = budgetCategoryLimitFormSchema;
  const retainedCategories = retained.map(({ category }) => category);

  const takenElsewhere = (index: number) =>
    (rows ?? []).flatMap((row, rowIndex) =>
      rowIndex !== index && row?.categoryUuid ? [row.categoryUuid] : [],
    );

  return (
    <>
      <Form.Item
        name="totalLimit"
        label={t('budgets.fields.totalLimit')}
        extra={t('budgets.hints.totalLimit')}
        dependencies={['categoryLimits']}
        rules={[
          zodRule(positiveMoneyInputSchema.nullish()),
          ({ getFieldValue }) => ({
            validator: (_rule, value: unknown) => {
              const limits: unknown = getFieldValue('categoryLimits');
              const hasCategoryLimits =
                Array.isArray(limits) && limits.length > 0;

              return value == null && !hasCategoryLimits
                ? Promise.reject(new Error(t('budgets.validation.empty')))
                : Promise.resolve();
            },
          }),
        ]}
      >
        <MoneyInput min="0" />
      </Form.Item>
      <Typography.Text strong>
        {t('budgets.fields.categoryLimits')}
      </Typography.Text>
      <Form.List name="categoryLimits">
        {(fields, { add, remove }) => (
          <>
            {fields.map(({ key, name }) => (
              <Row key={key} gutter={8} align="top" wrap={false}>
                <Col flex="auto">
                  <Form.Item
                    name={[name, 'categoryUuid']}
                    label={t('budgets.fields.category')}
                    rules={[zodRule(shape.categoryUuid)]}
                  >
                    <ReferenceSelect
                      listQuery={(search) =>
                        transactionCategoryReferencesQuery({
                          kind: 'EXPENSE',
                          status: 'ACTIVE',
                          name: search,
                        })
                      }
                      detailQuery={transactionCategoryQuery}
                      exclude={takenElsewhere(name)}
                      references={retainedCategories}
                    />
                  </Form.Item>
                </Col>
                <Col flex="180px">
                  <Form.Item
                    name={[name, 'limit']}
                    label={t('budgets.fields.limit')}
                    rules={[zodRule(shape.limit)]}
                  >
                    <MoneyInput min="0" />
                  </Form.Item>
                </Col>
                <Col style={{ paddingTop: 30 }}>
                  <IconActionButton
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    label={t('budgets.actions.removeCategoryLimit')}
                    onClick={() => remove(name)}
                  />
                </Col>
              </Row>
            ))}
            <Form.Item>
              <Button
                type="dashed"
                block
                icon={<PlusOutlined />}
                onClick={() => add()}
              >
                {t('budgets.actions.addCategoryLimit')}
              </Button>
            </Form.Item>
          </>
        )}
      </Form.List>
    </>
  );
};

interface BudgetFormModalProps {
  open: boolean;
  month: MonthRef;
  creating: boolean;
  initialValues: BudgetForm;
  retained: readonly BudgetCategoryLimit[];
  onClose: () => void;
}

const MODAL_WIDTH = 640;

export const BudgetFormModal = ({
  open,
  month,
  creating,
  initialValues,
  retained,
  onClose,
}: BudgetFormModalProps) => {
  const { t, i18n } = useTranslation();
  const { showError } = useFeedbackModal();
  const createMutation = useCreateBudget();
  const updateMutation = useUpdateBudget();
  const saveMutation = creating ? createMutation : updateMutation;

  const submit = (values: BudgetForm) => {
    saveMutation.mutate(
      { month, payload: toBudgetPayload(values) },
      {
        onSuccess: onClose,
        onError: (error) => {
          showError(error);

          if (isBudgetAlreadyCreated(error)) {
            onClose();
          }
        },
      },
    );
  };

  return (
    <FormModal<BudgetForm>
      open={open}
      title={t('budgets.form.title', {
        month: formatMonthLabel(month, i18n.language),
      })}
      initialValues={initialValues}
      submitting={saveMutation.isPending}
      width={MODAL_WIDTH}
      onSubmit={submit}
      onCancel={onClose}
    >
      <BudgetFormFields retained={retained} />
    </FormModal>
  );
};
