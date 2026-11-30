import { useCallback, useEffect, useRef, useState } from 'react';

const MULTIMODAL_AVAILABILITY_OPTIONS = {
  expectedInputs: [{ type: 'image' }, { type: 'text' }],
};

/**
 * Maps Chrome Prompt API availability strings to normalized status values.
 * @param {unknown} rawStatus
 * @returns {'available' | 'downloadable' | 'downloading' | 'unavailable'}
 */
function normalizeAvailabilityStatus(rawStatus) {
  const value = typeof rawStatus === 'string' ? rawStatus.toLowerCase().trim() : '';
  if (value === 'available' || value === 'readily') {
    return 'available';
  }
  if (value === 'downloadable' || value === 'after-download') {
    return 'downloadable';
  }
  if (value === 'downloading') {
    return 'downloading';
  }
  return 'unavailable';
}

/**
 * Safely probes Chrome's on-device LanguageModel multimodal availability.
 * @returns {Promise<{ status: 'available' | 'downloadable' | 'downloading' | 'unavailable', detail: string }>}
 */
async function probeLocalAiAvailability() {
  const languageModel = globalThis?.LanguageModel;
  if (!languageModel || typeof languageModel.availability !== 'function') {
    return {
      status: 'unavailable',
      detail: 'Chrome Prompt API (LanguageModel) is not supported in this browser.',
    };
  }

  let rawResult;
  let usedFallback = false;

  try {
    rawResult = await languageModel.availability(MULTIMODAL_AVAILABILITY_OPTIONS);
  } catch {
    usedFallback = true;
    try {
      rawResult = await languageModel.availability();
    } catch {
      return {
        status: 'unavailable',
        detail: 'Unable to query on-device LanguageModel availability.',
      };
    }
  }

  const status = normalizeAvailabilityStatus(rawResult);

  if (status === 'available') {
    return {
      status,
      detail: usedFallback
        ? 'On-device Gemini Nano detected (basic availability probe).'
        : 'On-device Gemini Nano multimodal ready.',
    };
  }

  if (status === 'downloadable') {
    return {
      status,
      detail: 'On-device Gemini Nano model is downloadable in Chrome.',
    };
  }

  if (status === 'downloading') {
    return {
      status,
      detail: 'On-device Gemini Nano model is currently downloading.',
    };
  }

  return {
    status: 'unavailable',
    detail: 'On-device multimodal Gemini Nano is unavailable on this device.',
  };
}

/**
 * Tracks browser connectivity and Chrome's on-device multimodal AI availability.
 *
 * @returns {{
 *   isOnline: boolean,
 *   localAiStatus: 'available' | 'downloadable' | 'downloading' | 'unavailable',
 *   localAiDetail: string,
 *   refreshLocalAiStatus: () => Promise<{ status: string, detail: string }>
 * }}
 */
export function useHybridStatus() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [localAiStatus, setLocalAiStatus] = useState('unavailable');
  const [localAiDetail, setLocalAiDetail] = useState('Checking on-device Gemini Nano availability...');

  const isMountedRef = useRef(true);
  const probeIdRef = useRef(0);

  const refreshLocalAiStatus = useCallback(async () => {
    const probeId = ++probeIdRef.current;
    const result = await probeLocalAiAvailability();

    if (isMountedRef.current && probeId === probeIdRef.current) {
      setLocalAiStatus(result.status);
      setLocalAiDetail(result.detail);
    }

    return result;
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    refreshLocalAiStatus();

    return () => {
      isMountedRef.current = false;
    };
  }, [refreshLocalAiStatus]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return {
    isOnline,
    localAiStatus,
    localAiDetail,
    refreshLocalAiStatus,
  };
}
