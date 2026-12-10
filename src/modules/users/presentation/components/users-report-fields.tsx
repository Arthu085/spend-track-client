import { Checkbox, ConfigProvider, DatePicker, Form, Radio } from 'antd';
import { type KeyboardEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { dateInputFormat } from '@/shared/date/date-only';
import type { RecordStatus } from '@/shared/domain/record-status.schema';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import {
  REPORT_ORIENTATIONS,
  USERS_REPORT_MAX_USERS,
  type UsersReportForm,
} from '../../domain/users-report';
import { userQuery, userReferencesQuery } from '../../infra/users.queries';

// Enter confirms a typed date, but the browser would also submit the form before the range is set.
const preventSubmitOnEnter = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    event.preventDefault();
  }
};

export const UsersReportFields = () => {
  const { t, i18n } = useTranslation();
  const { componentDisabled = false } = ConfigProvider.useConfig();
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
      <Form.Item name="createdPeriod" label={t('users.report.createdPeriod')}>
        <DatePicker.RangePicker
          format={dateInputFormat(i18n.language)}
          allowEmpty={[componentDisabled, componentDisabled]}
          onKeyDown={preventSubmitOnEnter}
          style={{ width: '100%' }}
        />
      </Form.Item>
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
      <Form.Item name="includeInactive" valuePropName="checked">
        <Checkbox
          onChange={({ target }) => {
            if (!target.checked) {
              removeInactiveUsers();
            }
          }}
        >
          {t('users.report.includeInactive')}
        </Checkbox>
      </Form.Item>
      <Form.Item name="orientation" label={t('users.report.orientation')}>
        <Radio.Group
          options={REPORT_ORIENTATIONS.map((orientation) => ({
            value: orientation,
            label: t(`users.report.orientations.${orientation}`),
          }))}
        />
      </Form.Item>
    </>
  );
};
