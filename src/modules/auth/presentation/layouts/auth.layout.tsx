import { Card, Flex } from 'antd';
import { Outlet } from 'react-router';
import { BrandLogo } from '@/core/branding/brand-logo';
import { LanguageSwitcher } from '@/core/i18n/language-switcher';
import { AppVersion } from '@/core/layout/app-version';
import { OfflineAlert } from '@/core/pwa/offline-alert';
import { ThemeToggle } from '@/core/theme/theme-toggle';

export const AuthLayout = () => (
  <Flex
    vertical
    align="center"
    justify="center"
    gap="small"
    style={{ minHeight: '100vh', padding: 16, boxSizing: 'border-box' }}
  >
    <Card style={{ width: '100%', maxWidth: 400 }}>
      <Flex vertical gap="large">
        <Flex align="center" justify="space-between" gap="small">
          <BrandLogo />
          <LanguageSwitcher />
        </Flex>
        <OfflineAlert />
        <Outlet />
      </Flex>
    </Card>
    <AppVersion />
    <ThemeToggle />
  </Flex>
);
