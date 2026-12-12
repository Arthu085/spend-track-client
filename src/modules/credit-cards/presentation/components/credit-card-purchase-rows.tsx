import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Flex, Form, Typography } from 'antd';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { IconActionButton } from '@/shared/components/icon-action-button';
import { MAX_PAGE_SIZE } from '@/shared/list/use-list-params';
import {
  type CreditCardPurchaseRowsForm,
  newCreditCardPurchaseRow,
  purchaseBatchSizeSchema,
} from '../../domain/credit-card-form.schemas';
import { useCreditCards } from '../../infra/credit-cards.queries';
import { CardStatementImport } from './card-statement-import';
import { CreditCardPurchaseFields } from './credit-card-purchase-fields';

const FIRST_CARD: ['purchases', number, 'cardUuid'] = [
  'purchases',
  0,
  'cardUuid',
];

const validateBatchSize = async (_rule: unknown, rows: unknown) => {
  const result = await purchaseBatchSizeSchema.safeParseAsync(rows);

  if (!result.success) {
    throw new Error(result.error.issues[0]?.message);
  }
};

const useDefaultCard = () => {
  const form = Form.useFormInstance<CreditCardPurchaseRowsForm>();
  const { data: cards } = useCreditCards({
    status: 'ACTIVE',
    limit: MAX_PAGE_SIZE,
  });
  const defaultCardUuid = cards?.data.find(({ isDefault }) => isDefault)?.uuid;

  useEffect(() => {
    if (
      defaultCardUuid &&
      !form.getFieldValue(FIRST_CARD) &&
      !form.isFieldTouched(FIRST_CARD)
    ) {
      form.setFieldValue(FIRST_CARD, defaultCardUuid);
    }
  }, [form, defaultCardUuid]);
};

export const CreditCardPurchaseRows = () => {
  const { t } = useTranslation();
  const form = Form.useFormInstance<CreditCardPurchaseRowsForm>();

  useDefaultCard();

  return (
    <>
      <Typography.Paragraph type="secondary">
        {t('creditCards.hints.installments')}
      </Typography.Paragraph>
      <CardStatementImport />
      <Form.List name="purchases" rules={[{ validator: validateBatchSize }]}>
        {(fields, { add, remove }, { errors }) => (
          <Flex vertical gap={16}>
            {fields.map(({ key, name }, index) => (
              <Card
                key={key}
                size="small"
                title={t('creditCards.purchases.create.row', {
                  number: index + 1,
                })}
                extra={
                  <IconActionButton
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    label={t('creditCards.actions.removePurchaseRow', {
                      number: index + 1,
                    })}
                    disabled={fields.length === 1}
                    onClick={() => remove(name)}
                  />
                }
              >
                <CreditCardPurchaseFields
                  fieldName={(field) => [name, field]}
                />
              </Card>
            ))}
            <Button
              type="dashed"
              block
              icon={<PlusOutlined />}
              onClick={() =>
                add(
                  newCreditCardPurchaseRow(
                    form.getFieldsValue().purchases.at(-1),
                  ),
                )
              }
            >
              {t('creditCards.actions.addPurchaseRow')}
            </Button>
            <Form.ErrorList errors={errors} />
          </Flex>
        )}
      </Form.List>
    </>
  );
};
