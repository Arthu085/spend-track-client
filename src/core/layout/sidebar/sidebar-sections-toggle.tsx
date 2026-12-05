import { MinusSquareOutlined, PlusSquareOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';

type SidebarSectionsToggleProps = {
  allOpen: boolean;
  onToggle: () => void;
};

export const SidebarSectionsToggle = ({
  allOpen,
  onToggle,
}: SidebarSectionsToggleProps) => {
  const { t } = useTranslation();
  const label = t(
    allOpen ? 'layout.collapseAllSections' : 'layout.expandAllSections',
  );

  return (
    <Tooltip title={label}>
      <Button
        type="text"
        size="small"
        icon={allOpen ? <MinusSquareOutlined /> : <PlusSquareOutlined />}
        aria-label={label}
        onClick={onToggle}
        style={{ flexShrink: 0 }}
      />
    </Tooltip>
  );
};
