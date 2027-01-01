"use client";

import { useEffect, useState } from "react";

/**
 * Delays updating the returned value until `delayMs` ms have passed
 * since the last change to `value`. Prevents excessive URL/API churn while typing.
 */
export function useDebouncedValue<T>(value: T, delayMs: number = 350): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
