import { UploadOutlined } from '@ant-design/icons';
import { Alert, Button, Flex, Form, Select, Typography, Upload } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  CreditCardPurchaseRow,
  CreditCardPurchaseRowsForm,
} from '../../domain/credit-card-form.schemas';
import type { ImportedCardPurchase } from '../../domain/statement-import/card-statement';
import {
  DEFAULT_STATEMENT_BANK,
  type StatementBankId,
  statementBankIds,
  statementBanks,
} from '../../domain/statement-import/statement-banks';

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
  const [bankId, setBankId] = useState<StatementBankId>(DEFAULT_STATEMENT_BANK);
  const bank = statementBanks[bankId];
  const invalidFileMessage = t('creditCards.statementImport.invalidFile', {
    bank: bank.name,
  });

  const addImportedRows = (text: string) => {
    const statement = bank.parse(text);

    if (!statement) {
      setNotice({
        type: 'error',
        message: invalidFileMessage,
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
        message: invalidFileMessage,
      }),
    );

    return false;
  };

  return (
    <Flex vertical gap={8} style={{ marginBottom: 16 }}>
      <Flex wrap gap={8} align="center">
        <Select
          aria-label={t('creditCards.statementImport.bank')}
          value={bankId}
          options={statementBankIds.map((id) => ({
            value: id,
            label: statementBanks[id].name,
          }))}
          onChange={setBankId}
          style={{ minWidth: 160 }}
        />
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
