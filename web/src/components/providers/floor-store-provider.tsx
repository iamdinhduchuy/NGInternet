'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { getRustWsUrl, rustApi } from '@/lib/rust-api';
import type { CashierEvent, FloorSnapshot } from '@/types/nginternet';

export type ConnectionState = 'connecting' | 'live' | 'offline';

interface FloorStoreContextValue {
  snapshot: FloorSnapshot | null;
  connection: ConnectionState;
  error: string | null;
  nowMs: number;
  refresh: () => Promise<void>;
}

const FloorStoreContext = React.createContext<FloorStoreContextValue | null>(
  null
);

export function FloorStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [snapshot, setSnapshot] = React.useState<FloorSnapshot | null>(null);
  const [connection, setConnection] =
    React.useState<ConnectionState>('connecting');
  const [error, setError] = React.useState<string | null>(null);
  const [nowMs, setNowMs] = React.useState<number>(0);

  const refresh = React.useCallback(async () => {
    try {
      const data = await rustApi.getSnapshot();
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Rust Core Server'
      );
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  React.useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const loadInitial = async () => {
      try {
        const data = await rustApi.getSnapshot();
        if (!active) return;
        setSnapshot(data);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach Rust Core Server'
        );
      }
    };

    const connect = () => {
      if (!active) return;

      try {
        ws = new WebSocket(getRustWsUrl());
      } catch {
        setConnection('offline');
        reconnectTimer = window.setTimeout(() => {
          setConnection('connecting');
          connect();
        }, 2500);
        return;
      }

      ws.onopen = () => {
        if (!active) return;
        setConnection('live');
        setError(null);
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const parsed = JSON.parse(String(event.data)) as CashierEvent;
          if (parsed.type === 'SNAPSHOT') {
            setSnapshot(parsed.payload);
            setError(null);
          } else if (parsed.type === 'NOTICE') {
            if (parsed.payload.level === 'WARN') {
              toast.warning(parsed.payload.message);
            } else {
              toast.info(parsed.payload.message);
            }
          }
        } catch {
          // Ignore malformed frames.
        }
      };

      ws.onerror = () => {
        if (!active) return;
        setConnection('offline');
      };

      ws.onclose = () => {
        if (!active) return;
        setConnection('offline');
        reconnectTimer = window.setTimeout(() => {
          setConnection('connecting');
          connect();
        }, 2500);
      };
    };

    void loadInitial();
    connect();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadInitial();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const effectiveNowMs =
    nowMs > 0 ? nowMs : snapshot ? Date.parse(snapshot.server_time) : 0;

  return (
    <FloorStoreContext.Provider
      value={{ snapshot, connection, error, nowMs: effectiveNowMs, refresh }}
    >
      {children}
    </FloorStoreContext.Provider>
  );
}

export function useFloorStore(): FloorStoreContextValue {
  const ctx = React.useContext(FloorStoreContext);
  if (!ctx) {
    throw new Error('useFloorStore must be used inside FloorStoreProvider');
  }
  return ctx;
}
