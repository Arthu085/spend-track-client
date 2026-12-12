import { Col, DatePicker, Form, Input, InputNumber, Row } from 'antd';
import { useTranslation } from 'react-i18next';
import {
  transactionCategoryQuery,
  transactionCategoryReferencesQuery,
} from '@/modules/transaction-categories/infra/transaction-categories.queries';
import { dateInputFormat } from '@/shared/date/date-only';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { zodRule } from '@/shared/forms/zod-rule';
import { MoneyInput } from '@/shared/money/money-input';
import {
  type CreditCardPurchaseForm,
  creditCardPurchaseFormSchema,
  MAX_INSTALLMENTS,
} from '../../domain/credit-card-form.schemas';
import type { CreditCardPurchase } from '../../domain/credit-card.schema';
import {
  creditCardQuery,
  creditCardReferencesQuery,
} from '../../infra/credit-cards.queries';

type PurchaseField = keyof CreditCardPurchaseForm;

interface CreditCardPurchaseFieldsProps {
  fieldName: (field: PurchaseField) => PurchaseField | [number, PurchaseField];
  purchase?: CreditCardPurchase;
}

const HALF_WIDTH = { xs: 24, sm: 12 } as const;
const THIRD_WIDTH = { xs: 24, sm: 8 } as const;

export const CreditCardPurchaseFields = ({
  fieldName,
  purchase,
}: CreditCardPurchaseFieldsProps) => {
  const { t, i18n } = useTranslation();
  const { shape } = creditCardPurchaseFormSchema;
  const isCreating = purchase === undefined;

  return (
    <>
      <Row gutter={16}>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name={fieldName('cardUuid')}
            label={t('creditCards.fields.card')}
            rules={[zodRule(shape.cardUuid)]}
          >
            <ReferenceSelect
              disabled={!isCreating}
              listQuery={(name) =>
                creditCardReferencesQuery({ status: 'ACTIVE', name })
              }
              detailQuery={creditCardQuery}
              references={purchase ? [purchase.card] : undefined}
            />
          </Form.Item>
        </Col>
        <Col {...HALF_WIDTH}>
          <Form.Item
            name={fieldName('categoryUuid')}
            label={t('creditCards.fields.category')}
            rules={[zodRule(shape.categoryUuid)]}
          >
            <ReferenceSelect
              listQuery={(name) =>
                transactionCategoryReferencesQuery({
                  kind: 'EXPENSE',
                  status: 'ACTIVE',
                  name,
                })
              }
              detailQuery={transactionCategoryQuery}
              references={purchase ? [purchase.category] : undefined}
            />
          </Form.Item>
        </Col>
      </Row>
      <Form.Item
        name={fieldName('description')}
        label={t('creditCards.fields.description')}
        rules={[zodRule(shape.description)]}
      >
        <Input autoComplete="off" />
      </Form.Item>
      <Row gutter={16}>
        <Col {...THIRD_WIDTH}>
          <Form.Item
            name={fieldName('amount')}
            label={t('creditCards.fields.amount')}
            rules={[zodRule(shape.amount)]}
          >
            <MoneyInput disabled={!isCreating} />
          </Form.Item>
        </Col>
        <Col {...THIRD_WIDTH}>
          <Form.Item
            name={fieldName('purchaseDate')}
            label={t('creditCards.fields.purchaseDate')}
            rules={[zodRule(shape.purchaseDate)]}
          >
            <DatePicker
              format={dateInputFormat(i18n.language)}
              disabled={!isCreating}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Col>
        <Col {...THIRD_WIDTH}>
          <Form.Item
            name={fieldName('installmentCount')}
            label={t('creditCards.fields.installmentCount')}
            rules={[zodRule(shape.installmentCount)]}
          >
            <InputNumber
              min={1}
              max={MAX_INSTALLMENTS}
              precision={0}
              disabled={!isCreating}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </Col>
      </Row>
      <Form.Item
        name={fieldName('notes')}
        label={t('creditCards.fields.notes')}
        rules={[zodRule(shape.notes)]}
      >
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} />
      </Form.Item>
    </>
  );
};
