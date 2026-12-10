import { PlusOutlined, PrinterOutlined } from '@ant-design/icons';
import { Button, Flex } from 'antd';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hasAbility } from '@/modules/authorization/domain/ability.schema';
import { useAbilities } from '@/modules/authorization/infra/abilities.queries';
import { ListPageHeader } from '@/shared/list/list-page-header';
import { useListParams } from '@/shared/list/use-list-params';
import { useListSorting } from '@/shared/list/use-list-sorting';
import {
  defaultUserFilters,
  userFiltersShape,
} from '../../domain/user-form.schemas';
import { type UserDetail, userSortBySchema } from '../../domain/user.schema';
import { useUsers } from '../../infra/users.queries';
import { CreateUserModal } from '../components/create-user.modal';
import { EditUserModal } from '../components/edit-user.modal';
import { UserDetailsModal } from '../components/user-details.modal';
import { UsersFilters } from '../components/users-filters';
import { UsersReportModal } from '../components/users-report.modal';
import { UsersTable } from '../components/users-table';

export const UsersPage = () => {
  const { t } = useTranslation();
  const { data: abilities = [] } = useAbilities();
  const listParams = useListParams(userFiltersShape, defaultUserFilters);
  const listSorting = useListSorting(userSortBySchema);
  const { page, limit, filters } = listParams;
  const usersQuery = useUsers({
    page,
    limit,
    ...filters,
    ...listSorting.sorting,
  });
  const [creating, setCreating] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [viewingUser, setViewingUser] = useState<UserDetail | null>(null);
  const [editingUser, setEditingUser] = useState<UserDetail | null>(null);

  const canCreateUsers = hasAbility(abilities, {
    action: 'CREATE',
    subject: 'USER',
  });

  return (
    <Flex vertical gap="middle">
      <ListPageHeader
        title={t('users.title')}
        primaryAction={
          canCreateUsers && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setCreating(true)}
            >
              {t('users.create.title')}
            </Button>
          )
        }
        secondaryActions={
          <Button icon={<PrinterOutlined />} onClick={() => setPrinting(true)}>
            {t('users.report.print')}
          </Button>
        }
      />
      <UsersFilters listParams={listParams} />
      <UsersTable
        query={usersQuery}
        listParams={listParams}
        listSorting={listSorting}
        onView={setViewingUser}
        onEdit={setEditingUser}
      />
      <CreateUserModal open={creating} onClose={() => setCreating(false)} />
      <UsersReportModal open={printing} onClose={() => setPrinting(false)} />
      <UserDetailsModal
        user={viewingUser}
        onClose={() => setViewingUser(null)}
      />
      <EditUserModal user={editingUser} onClose={() => setEditingUser(null)} />
    </Flex>
  );
};
