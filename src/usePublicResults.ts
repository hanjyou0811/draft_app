import { useCallback, useEffect, useRef, useState } from 'react';

import type { ResultsView } from '../shared/types.js';
import { api, ApiError } from './api.js';

export type PublicResultsPhase = 'loading' | 'ready' | 'unavailable' | 'notfound';

interface PublicResultsController {
  readonly phase: PublicResultsPhase;
  readonly results?: ResultsView;
  readonly busy: boolean;
  readonly message?: string;
  vote(targetMemberId: string): Promise<void>;
  clearMessage(): void;
}

function newer(current: ResultsView | undefined, incoming: ResultsView): ResultsView {
  return current === undefined || incoming.version >= current.version ? incoming : current;
}

export function usePublicResults(roomId: string): PublicResultsController {
  const [results, setResults] = useState<ResultsView>();
  const [phase, setPhase] = useState<PublicResultsPhase>('loading');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const mountedRef = useRef(true);
  const resultsRef = useRef<ResultsView | undefined>(undefined);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const apply = useCallback((incoming: ResultsView) => {
    setResults((current) => {
      const next = newer(current, incoming);
      resultsRef.current = next;
      return next;
    });
    setPhase('ready');
  }, []);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      if (!active) return;
      try {
        const fetched = await api.getResults(roomId);
        if (!active) return;
        apply(fetched);
        if (fetched.status === 'completed') return;
        timer = setTimeout(() => { void poll(); }, 1_500);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 404) {
          setPhase('notfound');
          return;
        }
        if (error instanceof ApiError && error.status === 403) {
          // Voting has not opened yet; keep checking at a slower cadence.
          if (resultsRef.current === undefined) setPhase('unavailable');
          timer = setTimeout(() => { void poll(); }, 3_000);
          return;
        }
        timer = setTimeout(() => { void poll(); }, 3_000);
      }
    };
    void poll();
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [apply, roomId]);

  const vote = useCallback(async (targetMemberId: string) => {
    if (busy) return;
    setBusy(true);
    setMessage(undefined);
    try {
      const updated = await api.voteAnon(roomId, targetMemberId);
      if (mountedRef.current) apply(updated);
    } catch (error) {
      if (mountedRef.current) {
        setMessage(error instanceof ApiError && !error.isNetworkFailure
          ? error.message
          : '投票を受け付けできませんでした。もう一度お試しください。');
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }, [apply, busy, roomId]);

  return {
    phase,
    ...(results === undefined ? {} : { results }),
    busy,
    ...(message === undefined ? {} : { message }),
    vote,
    clearMessage: () => setMessage(undefined),
  };
}
