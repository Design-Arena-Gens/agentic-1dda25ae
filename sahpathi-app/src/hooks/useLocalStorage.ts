import { useEffect, useMemo, useState } from "react";

export const useLocalStorage = <T,>(
  key: string,
  initialValue: T,
  options?: { serialize?: (value: T) => string; deserialize?: (value: string) => T }
) => {
  const serializeFn = useMemo(
    () => options?.serialize ?? ((value: T) => JSON.stringify(value)),
    [options?.serialize]
  );
  const deserializeFn = useMemo(
    () => options?.deserialize ?? ((value: string) => JSON.parse(value) as T),
    [options?.deserialize]
  );

  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initialValue;
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? deserializeFn(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, serializeFn(state));
    } catch {
      // ignore storage failures (private mode, etc.)
    }
  }, [key, serializeFn, state]);

  return [state, setState] as const;
};
