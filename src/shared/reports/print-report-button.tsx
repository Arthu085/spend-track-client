import { PrinterOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { useTranslation } from 'react-i18next';

interface PrintReportButtonProps {
  onClick: () => void;
}

export const PrintReportButton = ({ onClick }: PrintReportButtonProps) => {
  const { t } = useTranslation();

  return (
    <Button icon={<PrinterOutlined />} onClick={onClick}>
      {t('reports.print')}
    </Button>
  );
};
