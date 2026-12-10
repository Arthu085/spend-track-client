import { Button } from 'antd';
import type { ReactNode } from 'react';
import { useHref, useLinkClickHandler } from 'react-router';

interface ButtonLinkProps {
  to: string;
  icon?: ReactNode;
  children: ReactNode;
}

export const ButtonLink = ({ to, icon, children }: ButtonLinkProps) => {
  const href = useHref(to);
  const navigateOnClick = useLinkClickHandler<HTMLElement>(to);

  return (
    <Button href={href} icon={icon} onClick={navigateOnClick}>
      {children}
    </Button>
  );
};
