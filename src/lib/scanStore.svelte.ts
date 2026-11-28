import type { ScanResult } from '../../shared/types';

// Holder seneste scanning mellem scan-visning og formular
export const scanState = $state<{ result: ScanResult | null; preview: string | null }>({
  result: null,
  preview: null,
});
