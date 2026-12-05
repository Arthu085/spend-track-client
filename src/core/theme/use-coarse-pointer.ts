import { useSyncExternalStore } from 'react';

const coarsePointerQuery = '(pointer: coarse)';

const getIsCoarsePointer = () => window.matchMedia(coarsePointerQuery).matches;

const subscribe = (onChange: () => void) => {
  const mediaQuery = window.matchMedia(coarsePointerQuery);
  mediaQuery.addEventListener('change', onChange);

  return () => mediaQuery.removeEventListener('change', onChange);
};

export const useCoarsePointer = () =>
  useSyncExternalStore(subscribe, getIsCoarsePointer);
