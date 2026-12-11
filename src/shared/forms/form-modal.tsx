import { Form, Modal } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface FormModalProps<T> {
  open: boolean;
  title: ReactNode;
  submitText?: ReactNode;
  initialValues?: Partial<T>;
  submitting: boolean;
  readOnly?: boolean;
  width?: number;
  onSubmit: (values: T) => void;
  onCancel: () => void;
  children: ReactNode;
}

export const FormModal = <T extends object>({
  open,
  title,
  submitText,
  initialValues,
  submitting,
  readOnly = false,
  width,
  onSubmit,
  onCancel,
  children,
}: FormModalProps<T>) => {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      title={title}
      width={width}
      okText={submitText ?? t('common.save')}
      okButtonProps={{ htmlType: 'submit' }}
      cancelText={readOnly ? t('common.close') : undefined}
      footer={readOnly ? (_, { CancelBtn }) => <CancelBtn /> : undefined}
      confirmLoading={submitting}
      onCancel={onCancel}
      destroyOnHidden
      modalRender={(dom) => (
        <Form<T>
          layout="vertical"
          disabled={submitting || readOnly}
          initialValues={initialValues}
          onFinish={readOnly ? undefined : onSubmit}
        >
          {dom}
        </Form>
      )}
    >
      {children}
    </Modal>
  );
};
