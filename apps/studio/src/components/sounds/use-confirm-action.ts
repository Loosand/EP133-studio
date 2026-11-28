import { useCallback, useEffect, useRef, useState } from "react";

export interface ConfirmActionController {
  confirmingKey: string | null;
  isConfirming: (key: string) => boolean;
  confirmOrRun: (key: string, action: () => void | Promise<void>) => void;
  reset: () => void;
}

/**
 * Two-press guard for destructive or hardware-writing actions.
 * First press sets confirmingKey for timeoutMs; second press clears it and runs action.
 */
export function useConfirmAction(timeoutMs = 5000): ConfirmActionController {
  const [confirmingKey, setConfirmingKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    setConfirmingKey(null);
  }, [clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  const confirmOrRun = useCallback(
    (key: string, action: () => void | Promise<void>) => {
      if (confirmingKey === key) {
        clearTimer();
        setConfirmingKey(null);
        void action();
        return;
      }
      clearTimer();
      setConfirmingKey(key);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setConfirmingKey(null);
      }, timeoutMs);
    },
    [clearTimer, confirmingKey, timeoutMs],
  );

  const isConfirming = useCallback((key: string) => confirmingKey === key, [confirmingKey]);

  return { confirmingKey, isConfirming, confirmOrRun, reset };
}
