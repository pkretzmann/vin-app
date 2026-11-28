import type { ScanResult } from '../../shared/types';

// Holder seneste scanning mellem scan-visning og formular
export const scanState = $state<{ result: ScanResult | null; preview: string | null; photoKey: string | null }>({
  result: null,
  preview: null,
  photoKey: null, // foto gemt selvom genkendelsen fejlede – bruges ved manuel udfyldning
});
