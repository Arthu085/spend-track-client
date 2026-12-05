import { theme, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import { appVersion } from '@/core/config/app-version';

export const AppVersion = () => {
  const { t } = useTranslation();
  const { token } = theme.useToken();

  return (
    <Typography.Text type="secondary" style={{ fontSize: token.fontSizeSM }}>
      {t('layout.version', { version: appVersion })}
    </Typography.Text>
  );
};
