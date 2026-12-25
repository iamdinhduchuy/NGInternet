import type {
  FloorSnapshot,
  MemberView,
  OrderStatus,
  OrderView,
  PaymentMethod,
  SessionView,
  ShiftView,
  WalletTxView,
} from '@/types/nginternet';

export function getRustBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_RUST_API_URL?.replace(/\/$/, '') ||
    'http://127.0.0.1:8080'
  );
}

export function getRustWsUrl(): string {
  const http = getRustBaseUrl();
  const ws = http.startsWith('https://')
    ? http.replace(/^https:\/\//, 'wss://')
    : http.replace(/^http:\/\//, 'ws://');
  return `${ws}/api/v1/ws/cashier`;
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { idempotent?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.idempotent && !headers.has('Idempotency-Key')) {
    headers.set('Idempotency-Key', crypto.randomUUID());
  }

  const res = await fetch(`${getRustBaseUrl()}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) msg = body.error;
    } catch {
      // Ignore parse failures on non-JSON error bodies.
    }
    throw new Error(msg);
  }

  return (await res.json()) as T;
}

export const rustApi = {
  getSnapshot: () => requestJson<FloorSnapshot>('/api/v1/snapshot'),

  createMember: (payload: {
    username: string;
    full_name: string;
    phone: string;
    tier: string;
  }) =>
    requestJson<MemberView>('/api/v1/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMemberTransactions: (memberId: string) =>
    requestJson<WalletTxView[]>(`/api/v1/members/${memberId}/transactions`),

  topupMember: (
    memberId: string,
    payload: {
      main_amount_vnd: number;
      bonus_amount_vnd: number;
      note?: string;
      idempotency_key: string;
    }
  ) =>
    requestJson<WalletTxView>(`/api/v1/members/${memberId}/topup`, {
      method: 'POST',
      headers: { 'Idempotency-Key': payload.idempotency_key },
      body: JSON.stringify(payload),
    }),

  wakeMachine: (machineId: string) =>
    requestJson<{ ok: boolean; detail: string }>(
      `/api/v1/machines/${machineId}/wol`,
      { method: 'POST' }
    ),

  machinePower: (
    machineId: string,
    action: 'LOCK' | 'SHUTDOWN' | 'RESTART' | 'MAINTENANCE'
  ) =>
    requestJson<{ ok: boolean; detail: string }>(
      `/api/v1/machines/${machineId}/power`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    ),

  messageMachine: (machineId: string, text: string) =>
    requestJson<{ ok: boolean; detail: string }>(
      `/api/v1/machines/${machineId}/message`,
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      }
    ),

  openGuestSession: (machineId: string) =>
    requestJson<SessionView>('/api/v1/sessions/open-guest', {
      method: 'POST',
      body: JSON.stringify({ machine_id: machineId }),
    }),

  openMemberSession: (machineId: string, memberId: string) =>
    requestJson<SessionView>('/api/v1/sessions/open-member', {
      method: 'POST',
      body: JSON.stringify({ machine_id: machineId, member_id: memberId }),
    }),

  transferSession: (sessionId: string, targetMachineId: string) =>
    requestJson<SessionView>(`/api/v1/sessions/${sessionId}/transfer`, {
      method: 'POST',
      body: JSON.stringify({ target_machine_id: targetMachineId }),
    }),

  closeSession: (sessionId: string) =>
    requestJson<SessionView>(`/api/v1/sessions/${sessionId}/close`, {
      method: 'POST',
    }),

  createOrder: (payload: {
    machine_id?: string | null;
    payment_method: PaymentMethod;
    items: Array<{ product_id: string; qty: number }>;
    note?: string;
    idempotency_key: string;
  }) =>
    requestJson<OrderView>('/api/v1/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': payload.idempotency_key },
      body: JSON.stringify(payload),
    }),

  updateOrderStatus: (orderId: string, status: OrderStatus) =>
    requestJson<OrderView>(`/api/v1/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  openShift: (cashierName: string, openingCashVnd: number) =>
    requestJson<ShiftView>('/api/v1/shifts/open', {
      method: 'POST',
      body: JSON.stringify({
        cashier_name: cashierName,
        opening_cash_vnd: openingCashVnd,
      }),
    }),

  closeShift: (actualCashVnd: number, note?: string) =>
    requestJson<ShiftView>('/api/v1/shifts/close', {
      method: 'POST',
      body: JSON.stringify({
        actual_cash_vnd: actualCashVnd,
        note,
      }),
    }),
};
