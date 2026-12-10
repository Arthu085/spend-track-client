import { Checkbox, type CheckboxProps, Form } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface IncludeInactiveFieldProps {
  label?: ReactNode;
  onChange?: CheckboxProps['onChange'];
}

export const IncludeInactiveField = ({
  label,
  onChange,
}: IncludeInactiveFieldProps) => {
  const { t } = useTranslation();

  return (
    <Form.Item name="includeInactive" valuePropName="checked">
      <Checkbox onChange={onChange}>
        {label ?? t('reports.includeInactive')}
      </Checkbox>
    </Form.Item>
  );
};
