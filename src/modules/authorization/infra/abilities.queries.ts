import { queryOptions, useQuery } from '@tanstack/react-query';
import { authRevalidationOptions } from '@/modules/auth/infra/auth.queries';
import {
  type Action,
  canPerform,
  hasAbility,
  type Subject,
} from '../domain/ability.schema';
import { fetchAbilityCatalog, fetchOwnAbilities } from './abilities.api';

export const abilitiesQuery = queryOptions({
  ...authRevalidationOptions,
  queryKey: ['authorization', 'abilities'],
  queryFn: fetchOwnAbilities,
});

export const abilityCatalogQuery = queryOptions({
  queryKey: ['authorization', 'ability-catalog'],
  queryFn: fetchAbilityCatalog,
});

export const useAbilities = () => useQuery(abilitiesQuery);

export const useAbilityCatalog = ({ enabled }: { enabled: boolean }) =>
  useQuery({ ...abilityCatalogQuery, enabled });

export const useCan = () => {
  const { data: abilities = [] } = useAbilities();

  return (
    action: Action,
    subject: Subject,
    dependencies: readonly Subject[] = [],
  ) =>
    canPerform(abilities, action, subject) &&
    dependencies.every((dependency) =>
      hasAbility(abilities, { action: 'READ', subject: dependency }),
    );
};
