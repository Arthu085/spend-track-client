import { Flex, Result } from 'antd';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { AppRoutes } from '@/core/router/app-routes';

interface ForbiddenPageProps {
  requirements: readonly string[];
}

export const ForbiddenPage = ({ requirements }: ForbiddenPageProps) => {
  const { t } = useTranslation();

  return (
    <Result
      status="403"
      title={t('forbidden.title')}
      subTitle={
        <Flex vertical>
          <span>{t('forbidden.subtitle')}</span>
          <span>
            {t('forbidden.requirements', {
              requirements: requirements.join(', '),
            })}
          </span>
        </Flex>
      }
      extra={
        <Link to={AppRoutes.DASHBOARD}>{t('common.backToDashboard')}</Link>
      }
    />
  );
};
