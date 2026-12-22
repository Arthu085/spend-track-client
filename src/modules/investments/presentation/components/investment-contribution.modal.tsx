import { Form, Typography } from 'antd';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { todayDateOnly } from '@/shared/date/date-only';
import { useFeedbackModal } from '@/shared/feedback/use-feedback-modal';
import { FormModal } from '@/shared/forms/form-modal';
import { ReferenceSelect } from '@/shared/forms/reference-select';
import { zodRule } from '@/shared/forms/zod-rule';
import {
  type InvestmentContributionForm,
  investmentContributionFormSchema,
  toInvestmentMovementPayload,
} from '../../domain/investment-form.schemas';
import type { Investment } from '../../domain/investment.schema';
import {
  investmentQuery,
  investmentReferencesQuery,
  useCreateInvestmentMovement,
} from '../../infra/investments.queries';
import { InvestmentMovementFields } from './investment-movement-fields';

export type ContributionInvestment = Pick<Investment, 'uuid' | 'name'>;

interface InvestmentSelectProps {
  preselected?: ContributionInvestment;
}

interface ContributionFieldsProps extends InvestmentSelectProps {
  suggestAmount: boolean;
}

const InvestmentSelect = ({ preselected }: InvestmentSelectProps) => {
  const { t } = useTranslation();

  return (
    <Form.Item
      name="investmentUuid"
      label={t('investments.fields.investment')}
      rules={[zodRule(investmentContributionFormSchema.shape.investmentUuid)]}
    >
      <ReferenceSelect
        listQuery={(name) =>
          investmentReferencesQuery({ status: 'ACTIVE', name })
        }
        detailQuery={investmentQuery}
        references={preselected ? [preselected] : undefined}
      />
    </Form.Item>
  );
};

const ContributionFields = ({
  preselected,
  suggestAmount,
}: ContributionFieldsProps) => {
  const investmentUuid = Form.useWatch<string | undefined>('investmentUuid');

  return (
    <>
      <InvestmentSelect preselected={preselected} />
      <InvestmentMovementFields
        type="CONTRIBUTION"
        investmentUuid={investmentUuid}
        suggestAmount={suggestAmount}
      />
    </>
  );
};

interface InvestmentContributionModalProps {
  open: boolean;
  investment?: ContributionInvestment;
  draft?: Partial<InvestmentContributionForm>;
  onCreated?: () => void;
  onClose: () => void;
}

export const InvestmentContributionModal = ({
  open,
  investment,
  draft,
  onCreated,
  onClose,
}: InvestmentContributionModalProps) => {
  const { t } = useTranslation();
  const { showError } = useFeedbackModal();
  const mutation = useCreateInvestmentMovement();

  const submit = (values: InvestmentContributionForm) => {
    const form = investmentContributionFormSchema.parse(values);

    mutation.mutate(
      {
        investmentUuid: form.investmentUuid,
        ...toInvestmentMovementPayload('CONTRIBUTION', form),
      },
      {
        onSuccess: () => {
          onCreated?.();
          onClose();
        },
        onError: showError,
      },
    );
  };

  return (
    <FormModal<InvestmentContributionForm>
      open={open}
      title={t('investments.contribution.title')}
      initialValues={{
        investmentUuid: investment?.uuid,
        date: dayjs(todayDateOnly()),
        state: 'COMPLETED',
        ...draft,
      }}
      submitting={mutation.isPending}
      onSubmit={submit}
      onCancel={onClose}
    >
      <Typography.Paragraph type="secondary">
        {t('investments.contribution.hint')}
      </Typography.Paragraph>
      <ContributionFields
        preselected={investment}
        suggestAmount={draft?.amount === undefined}
      />
    </FormModal>
  );
};
