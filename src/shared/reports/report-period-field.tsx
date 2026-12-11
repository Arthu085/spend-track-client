import { ConfigProvider, DatePicker, Form } from 'antd';
import type { KeyboardEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { dateInputFormat } from '@/shared/date/date-only';

// Enter confirms a typed date, but the browser would also submit the form before the range is set.
const preventSubmitOnEnter = (event: KeyboardEvent) => {
  if (event.key === 'Enter') {
    event.preventDefault();
  }
};

interface ReportPeriodFieldProps {
  name: string;
  label: ReactNode;
}

export const ReportPeriodField = ({ name, label }: ReportPeriodFieldProps) => {
  const { i18n } = useTranslation();
  const { componentDisabled = false } = ConfigProvider.useConfig();

  return (
    <Form.Item name={name} label={label}>
      <DatePicker.RangePicker
        format={dateInputFormat(i18n.language)}
        allowEmpty={[componentDisabled, componentDisabled]}
        onKeyDown={preventSubmitOnEnter}
        style={{ width: '100%' }}
      />
    </Form.Item>
  );
};
