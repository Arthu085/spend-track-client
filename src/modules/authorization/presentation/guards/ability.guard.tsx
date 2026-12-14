import { Navigate, Outlet } from 'react-router';
import { ForbiddenPage } from '@/core/pages/forbidden.page';
import { PageLoader } from '@/shared/components/page-loader';
import { type Ability, hasAbility } from '../../domain/ability.schema';
import { getAbilityLabel } from '../components/ability-labels';
import { useAbilities } from '../../infra/abilities.queries';

interface AbilityGuardProps {
  ability: Ability;
  redirectTo?: string;
}

export const AbilityGuard = ({ ability, redirectTo }: AbilityGuardProps) => {
  const { data: abilities, isPending, isError, error } = useAbilities();

  if (isPending) {
    return <PageLoader />;
  }

  if (isError && abilities === undefined) {
    throw error;
  }

  if (!hasAbility(abilities, ability)) {
    return redirectTo ? (
      <Navigate to={redirectTo} replace />
    ) : (
      <ForbiddenPage requirements={[getAbilityLabel(ability)]} />
    );
  }

  return <Outlet />;
};
