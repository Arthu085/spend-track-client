import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCoarsePointer } from '../use-coarse-pointer';

const stubPointer = (coarse: boolean) => {
  const mediaQuery = Object.assign(new EventTarget(), {
    matches: coarse,
    media: '(pointer: coarse)',
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
  });
  vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQuery);

  return (nextCoarse: boolean) => {
    mediaQuery.matches = nextCoarse;
    mediaQuery.dispatchEvent(new Event('change'));
  };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCoarsePointer', () => {
  it.each([true, false])('reports a coarse pointer as %s', (coarse) => {
    stubPointer(coarse);

    const { result } = renderHook(() => useCoarsePointer());

    expect(result.current).toBe(coarse);
  });

  it('follows pointer changes', () => {
    const changePointer = stubPointer(false);
    const { result } = renderHook(() => useCoarsePointer());

    act(() => changePointer(true));

    expect(result.current).toBe(true);
  });
});
