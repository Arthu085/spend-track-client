import { UploadOutlined } from '@ant-design/icons';
import { Alert, Button, Flex, Form, Typography, Upload } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  CreditCardPurchaseRow,
  CreditCardPurchaseRowsForm,
} from '../../domain/credit-card-form.schemas';
import type { ImportedCardPurchase } from '../../domain/statement-import/card-statement';
import { parseNubankStatement } from '../../domain/statement-import/nubank-statement';

interface ImportNotice {
  type: 'success' | 'warning' | 'error';
  message: string;
}

const isBlankRow = (row: CreditCardPurchaseRow) =>
  !row.description?.trim() && !row.amount && !row.notes?.trim();

const rowOf = (
  purchase: ImportedCardPurchase,
  defaults: CreditCardPurchaseRow | undefined,
): CreditCardPurchaseRow => ({
  cardUuid: defaults?.cardUuid,
  categoryUuid: defaults?.categoryUuid,
  description: purchase.description,
  amount: purchase.amount,
  purchaseDate: dayjs(purchase.purchaseDate),
  installmentCount: purchase.installmentCount,
});

export const CardStatementImport = () => {
  const { t } = useTranslation();
  const form = Form.useFormInstance<CreditCardPurchaseRowsForm>();
  const [notice, setNotice] = useState<ImportNotice>();

  const addImportedRows = (text: string) => {
    const statement = parseNubankStatement(text);

    if (!statement) {
      setNotice({
        type: 'error',
        message: t('creditCards.statementImport.invalidFile'),
      });
      return;
    }

    if (statement.purchases.length === 0) {
      setNotice({
        type: 'warning',
        message: t('creditCards.statementImport.nothingToImport'),
      });
      return;
    }

    const current = form.getFieldsValue().purchases;

    form.setFieldValue('purchases', [
      ...current.filter((row) => !isBlankRow(row)),
      ...statement.purchases.map((purchase) => rowOf(purchase, current[0])),
    ]);
    setNotice({
      type: 'success',
      message: t('creditCards.statementImport.imported', {
        count: statement.purchases.length,
        skipped: statement.skippedRows,
      }),
    });
  };

  const importFile = (file: File) => {
    file.text().then(addImportedRows, () =>
      setNotice({
        type: 'error',
        message: t('creditCards.statementImport.invalidFile'),
      }),
    );

    return false;
  };

  return (
    <Flex vertical gap={8} style={{ marginBottom: 16 }}>
      <Flex wrap gap={8} align="center">
        <Upload
          accept=".csv,text/csv"
          showUploadList={false}
          beforeUpload={importFile}
        >
          <Button icon={<UploadOutlined />}>
            {t('creditCards.statementImport.action')}
          </Button>
        </Upload>
        <Typography.Text type="secondary">
          {t('creditCards.statementImport.hint')}
        </Typography.Text>
      </Flex>
      {notice && (
        <Alert
          type={notice.type}
          showIcon
          closable
          title={notice.message}
          onClose={() => setNotice(undefined)}
        />
      )}
    </Flex>
  );
};
