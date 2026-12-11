import { Form } from 'antd';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordStatus } from '@/shared/domain/record-status.schema';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { IncludeInactiveField } from '@/shared/reports/include-inactive-field';
import { ReportPeriodField } from '@/shared/reports/report-period-field';
import {
  USERS_REPORT_MAX_USERS,
  type UsersReportForm,
} from '../../domain/users-report';
import { userQuery, userReferencesQuery } from '../../infra/users.queries';

export const UsersReportFields = () => {
  const { t } = useTranslation();
  const form = Form.useFormInstance<UsersReportForm>();
  const includeInactive = Form.useWatch('includeInactive', form) ?? false;
  const selectedStatuses = useRef(new Map<string, RecordStatus>());

  const removeInactiveUsers = () => {
    const { userUuids } = form.getFieldsValue();

    form.setFieldValue(
      'userUuids',
      userUuids?.filter(
        (uuid) => selectedStatuses.current.get(uuid) !== 'INACTIVE',
      ),
    );
  };

  return (
    <>
      <ReportPeriodField
        name="createdPeriod"
        label={t('users.report.createdPeriod')}
      />
      <Form.Item name="userUuids" label={t('users.report.users')}>
        <ReferenceSelect
          mode="multiple"
          allowClear
          maxCount={USERS_REPORT_MAX_USERS}
          placeholder={t('users.report.allUsers')}
          listQuery={(name) => userReferencesQuery({ includeInactive, name })}
          detailQuery={userQuery}
          onSelect={(uuid, { reference }) => {
            if (reference) {
              selectedStatuses.current.set(String(uuid), reference.status);
            }
          }}
        />
      </Form.Item>
      <IncludeInactiveField
        label={t('users.report.includeInactive')}
        onChange={({ target }) => {
          if (!target.checked) {
            removeInactiveUsers();
          }
        }}
      />
    </>
  );
};
