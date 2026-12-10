import { Flex, Grid, Typography } from 'antd';
import { Fragment, type ReactNode } from 'react';

const TITLE_MIN_WIDTH = 280;

interface ListPageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
}

export const ListPageHeader = ({
  title,
  description,
  primaryAction,
  secondaryActions,
}: ListPageHeaderProps) => {
  const { xs = false } = Grid.useBreakpoint();
  const primary = <Fragment key="primary">{primaryAction}</Fragment>;
  const secondary = <Fragment key="secondary">{secondaryActions}</Fragment>;

  return (
    <Flex
      vertical={xs}
      justify="space-between"
      align={xs ? 'stretch' : 'center'}
      gap="middle"
      wrap={!xs}
    >
      <div style={{ flex: xs ? undefined : `1 1 ${TITLE_MIN_WIDTH}px` }}>
        <Typography.Title level={2} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        {description && (
          <Typography.Text type="secondary">{description}</Typography.Text>
        )}
      </div>
      {(primaryAction || secondaryActions) && (
        <Flex vertical={xs} gap="small" flex="none">
          {xs ? [primary, secondary] : [secondary, primary]}
        </Flex>
      )}
    </Flex>
  );
};
