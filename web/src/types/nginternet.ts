export type MachineStatus =
  | 'OFFLINE'
  | 'LOCKED'
  | 'IN_USE'
  | 'DISCONNECTED'
  | 'MAINTENANCE';

export type SessionType = 'PREPAID_MEMBER' | 'POSTPAID_GUEST';
export type SessionStatus = 'ACTIVE' | 'PAUSED_OFFLINE' | 'CLOSED';
export type TxType =
  | 'TOPUP'
  | 'SESSION_CHARGE'
  | 'FNB_PURCHASE'
  | 'REFUND'
  | 'ADJUSTMENT';
export type OrderStatus = 'PENDING' | 'PREPARING' | 'DELIVERED' | 'CANCELLED';
export type PaymentMethod = 'WALLET' | 'CASH' | 'SESSION_TAB';
export type ShiftStatus = 'OPEN' | 'CLOSED';

export interface MachineGroupView {
  id: string;
  code: string;
  name: string;
  hourly_rate_vnd: number;
  sort_order: number;
}

export interface MachineView {
  id: string;
  group_id: string;
  group_code: string;
  code: string;
  mac_address: string;
  local_ip: string;
  status: MachineStatus;
  agent_connected: boolean;
  last_seen_at: string | null;
  cpu_temp_c: number | null;
  gpu_temp_c: number | null;
}

export interface MemberView {
  id: string;
  username: string;
  full_name: string;
  phone: string;
  tier: string;
  main_balance_vnd: number;
  bonus_balance_vnd: number;
  is_locked: boolean;
  created_at: string;
}

export interface SessionView {
  id: string;
  machine_id: string;
  machine_code: string;
  member_id: string | null;
  member_username: string | null;
  session_type: SessionType;
  status: SessionStatus;
  hourly_rate_vnd: number;
  started_at: string;
  last_billed_at: string;
  ended_at: string | null;
  total_charged_vnd: number;
}

export interface WalletTxView {
  id: number;
  member_id: string;
  member_username: string;
  session_id: string | null;
  tx_type: TxType;
  main_delta_vnd: number;
  bonus_delta_vnd: number;
  main_after_vnd: number;
  bonus_after_vnd: number;
  idempotency_key: string;
  note: string | null;
  created_at: string;
}

export interface ProductView {
  id: string;
  name: string;
  category: string;
  price_vnd: number;
  stock_qty: number;
  is_available: boolean;
}

export interface OrderItemView {
  product_id: string;
  product_name: string;
  qty: number;
  unit_price_vnd: number;
}

export interface OrderView {
  id: string;
  machine_id: string | null;
  machine_code: string | null;
  session_id: string | null;
  member_id: string | null;
  payment_method: PaymentMethod;
  status: OrderStatus;
  total_vnd: number;
  note: string | null;
  items: OrderItemView[];
  created_at: string;
}

export interface ShiftView {
  id: string;
  cashier_name: string;
  status: ShiftStatus;
  opened_at: string;
  closed_at: string | null;
  opening_cash_vnd: number;
  cash_topup_vnd: number;
  cash_fnb_vnd: number;
  cash_guest_vnd: number;
  expected_cash_vnd: number;
  actual_cash_vnd: number | null;
  note: string | null;
}

export interface FloorSnapshot {
  demo_mode: boolean;
  server_time: string;
  branch_name: string;
  groups: MachineGroupView[];
  machines: MachineView[];
  members: MemberView[];
  active_sessions: SessionView[];
  recent_transactions: WalletTxView[];
  products: ProductView[];
  orders: OrderView[];
  active_shift: ShiftView | null;
  shift_history: ShiftView[];
}

export type CashierEvent =
  | { type: 'SNAPSHOT'; payload: FloorSnapshot }
  | { type: 'NOTICE'; payload: { level: string; message: string } };
