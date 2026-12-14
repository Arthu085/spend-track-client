import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import { ForbiddenPage } from '@/core/pages/forbidden.page';
import { useSession } from '@/modules/auth/infra/auth.queries';
import { hasAdminRole } from '../../domain/role.schema';

export const AdminGuard = () => {
  const { data: user } = useSession();
  const { t } = useTranslation();

  if (!user || !hasAdminRole(user.roles)) {
    return <ForbiddenPage requirements={[t('authorization.adminRole')]} />;
  }

  return <Outlet />;
};
