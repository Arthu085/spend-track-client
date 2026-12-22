import { useState } from 'react';
import type { SimulatedItem } from '../../domain/simulation.schema';

export interface SimulatedItemEntry {
  id: number;
  active: boolean;
  item: SimulatedItem;
}

export const useSimulatedItems = () => {
  const [entries, setEntries] = useState<readonly SimulatedItemEntry[]>([]);

  const change = (id: number, changes: Partial<SimulatedItemEntry>) =>
    setEntries((current) =>
      current.map((entry) =>
        entry.id === id ? { ...entry, ...changes } : entry,
      ),
    );

  return {
    entries,
    activeItems: entries.filter(({ active }) => active).map(({ item }) => item),
    add: (item: SimulatedItem) =>
      setEntries((current) => [
        ...current,
        { id: (current.at(-1)?.id ?? 0) + 1, active: true, item },
      ]),
    update: (id: number, item: SimulatedItem) => change(id, { item }),
    toggle: ({ id, active }: SimulatedItemEntry) =>
      change(id, { active: !active }),
    remove: ({ id }: SimulatedItemEntry) =>
      setEntries((current) => current.filter((entry) => entry.id !== id)),
    clear: () => setEntries([]),
  };
};
