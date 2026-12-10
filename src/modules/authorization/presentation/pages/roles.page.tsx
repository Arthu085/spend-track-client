import { Flex } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListSorting } from '@/shared/list/use-list-sorting';
import { type Role, roleSortBySchema } from '../../domain/role.schema';
import { useRoles } from '../../infra/roles.queries';
import { RoleAbilitiesModal } from '../components/role-abilities.modal';
import { RolesTable } from '../components/roles-table';

export const RolesPage = () => {
  const { t } = useTranslation();
  const listSorting = useListSorting(roleSortBySchema);
  const rolesQuery = useRoles(listSorting.sorting);
  const [openRole, setOpenRole] = useState<Role | null>(null);

  return (
    <Flex vertical gap="middle">
      <ListPageHeader title={t('roles.title')} />
      <RolesTable
        query={rolesQuery}
        listSorting={listSorting}
        onOpenAbilities={setOpenRole}
      />
      <RoleAbilitiesModal role={openRole} onClose={() => setOpenRole(null)} />
    </Flex>
  );
};
