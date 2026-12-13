import { useCallback, useEffect, useState } from 'react';

const STORAGE_PREFIX = 'oft:checked:';

export function useCheckedIngredients(recipeId: string) {
  const storageKey = `${STORAGE_PREFIX}${recipeId}`;
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setChecked(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
    } catch {
      setChecked({});
    }
  }, [storageKey]);

  const toggleItem = useCallback(
    (itemKey: string) => {
      setChecked((prev) => {
        const next = { ...prev, [itemKey]: !prev[itemKey] };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [storageKey],
  );

  const resetAll = useCallback(() => {
    setChecked({});
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  const checkedCount = Object.values(checked).filter(Boolean).length;

  return { checked, toggleItem, resetAll, checkedCount };
}
