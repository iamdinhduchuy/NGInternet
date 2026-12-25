use crate::error::AppError;
use chrono::{DateTime, Duration, Utc};
use ng_protocol::{
    FloorSnapshot, MachineGroupView, MachineStatus, MachineView, MemberView, OrderItemView,
    OrderStatus, OrderView, PaymentMethod, ProductView, SessionStatus, SessionType, SessionView,
    ShiftStatus, ShiftView, TxType, WalletTxView,
};
use std::collections::{HashMap, HashSet};
use uuid::Uuid;

pub struct BillingTickOutcome {
    pub updated: bool,
    pub locked_machines: Vec<(Uuid, String)>,
    pub balance_syncs: Vec<(Uuid, i64, i64, i64)>,
}

pub struct MemberTxInput {
    pub member_id: Uuid,
    pub session_id: Option<Uuid>,
    pub tx_type: TxType,
    pub main_delta_vnd: i64,
    pub bonus_delta_vnd: i64,
    pub idempotency_key: String,
    pub note: Option<String>,
}

pub struct DemoStore {
    pub branch_name: String,
    pub groups: Vec<MachineGroupView>,
    pub machines: Vec<MachineView>,
    pub members: Vec<MemberView>,
    pub sessions: Vec<SessionView>,
    pub transactions: Vec<WalletTxView>,
    pub seen_idempotency: HashSet<String>,
    pub next_tx_id: i64,
    pub products: Vec<ProductView>,
    pub orders: Vec<OrderView>,
    pub active_shift: Option<ShiftView>,
    pub shift_history: Vec<ShiftView>,
}

impl DemoStore {
    pub fn seeded() -> Self {
        let now = Utc::now();
        let grp_std = Uuid::from_u128(0x2222_2222_2222_2222_2222_2222_2222_2201);
        let grp_vip = Uuid::from_u128(0x2222_2222_2222_2222_2222_2222_2222_2202);
        let grp_pro = Uuid::from_u128(0x2222_2222_2222_2222_2222_2222_2222_2203);

        let groups = vec![
            MachineGroupView {
                id: grp_std,
                code: "STANDARD".to_string(),
                name: "Standard Zone".to_string(),
                hourly_rate_vnd: 10_000,
                sort_order: 1,
            },
            MachineGroupView {
                id: grp_vip,
                code: "VIP".to_string(),
                name: "VIP Zone".to_string(),
                hourly_rate_vnd: 15_000,
                sort_order: 2,
            },
            MachineGroupView {
                id: grp_pro,
                code: "ARENA".to_string(),
                name: "Tournament Arena".to_string(),
                hourly_rate_vnd: 22_000,
                sort_order: 3,
            },
        ];

        let machine_defs = [
            (
                "MAY-01",
                grp_std,
                "STANDARD",
                "aa:bb:cc:00:01:01",
                "192.168.10.101",
                MachineStatus::InUse,
            ),
            (
                "MAY-02",
                grp_std,
                "STANDARD",
                "aa:bb:cc:00:01:02",
                "192.168.10.102",
                MachineStatus::Locked,
            ),
            (
                "MAY-03",
                grp_std,
                "STANDARD",
                "aa:bb:cc:00:01:03",
                "192.168.10.103",
                MachineStatus::InUse,
            ),
            (
                "MAY-04",
                grp_std,
                "STANDARD",
                "aa:bb:cc:00:01:04",
                "192.168.10.104",
                MachineStatus::Locked,
            ),
            (
                "MAY-05",
                grp_std,
                "STANDARD",
                "aa:bb:cc:00:01:05",
                "192.168.10.105",
                MachineStatus::Offline,
            ),
            (
                "MAY-06",
                grp_std,
                "STANDARD",
                "aa:bb:cc:00:01:06",
                "192.168.10.106",
                MachineStatus::Maintenance,
            ),
            (
                "VIP-01",
                grp_vip,
                "VIP",
                "aa:bb:cc:00:02:01",
                "192.168.10.201",
                MachineStatus::InUse,
            ),
            (
                "VIP-02",
                grp_vip,
                "VIP",
                "aa:bb:cc:00:02:02",
                "192.168.10.202",
                MachineStatus::Locked,
            ),
            (
                "VIP-03",
                grp_vip,
                "VIP",
                "aa:bb:cc:00:02:03",
                "192.168.10.203",
                MachineStatus::Locked,
            ),
            (
                "VIP-04",
                grp_vip,
                "VIP",
                "aa:bb:cc:00:02:04",
                "192.168.10.204",
                MachineStatus::Disconnected,
            ),
            (
                "PRO-01",
                grp_pro,
                "ARENA",
                "aa:bb:cc:00:03:01",
                "192.168.10.221",
                MachineStatus::Locked,
            ),
            (
                "PRO-02",
                grp_pro,
                "ARENA",
                "aa:bb:cc:00:03:02",
                "192.168.10.222",
                MachineStatus::Offline,
            ),
        ];

        let machines: Vec<MachineView> = machine_defs
            .iter()
            .enumerate()
            .map(|(i, (code, gid, gcode, mac, ip, status))| {
                let id = Uuid::from_u128(0x4444_0000_0000_0000_0000_0000_0000_0001 + i as u128);
                let online =
                    !matches!(status, MachineStatus::Offline | MachineStatus::Disconnected);
                MachineView {
                    id,
                    group_id: *gid,
                    group_code: (*gcode).to_string(),
                    code: (*code).to_string(),
                    mac_address: (*mac).to_string(),
                    local_ip: (*ip).to_string(),
                    status: *status,
                    agent_connected: online,
                    last_seen_at: Some(now - Duration::seconds(if online { 2 } else { 180 })),
                    cpu_temp_c: if online {
                        Some(54 + (i as u8 % 9))
                    } else {
                        None
                    },
                    gpu_temp_c: if online {
                        Some(58 + (i as u8 % 11))
                    } else {
                        None
                    },
                }
            })
            .collect();

        let members = vec![
            MemberView {
                id: Uuid::from_u128(0x5555_0000_0000_0000_0000_0000_0000_0001),
                username: "minhpro99".to_string(),
                full_name: "Nguyen Tuan Minh".to_string(),
                phone: "0901234561".to_string(),
                tier: "VIP".to_string(),
                main_balance_vnd: 85_000,
                bonus_balance_vnd: 15_000,
                is_locked: false,
                created_at: now - Duration::days(30),
            },
            MemberView {
                id: Uuid::from_u128(0x5555_0000_0000_0000_0000_0000_0000_0002),
                username: "khanhfps".to_string(),
                full_name: "Tran Quoc Khanh".to_string(),
                phone: "0901234562".to_string(),
                tier: "VIP".to_string(),
                main_balance_vnd: 140_000,
                bonus_balance_vnd: 0,
                is_locked: false,
                created_at: now - Duration::days(18),
            },
            MemberView {
                id: Uuid::from_u128(0x5555_0000_0000_0000_0000_0000_0000_0003),
                username: "linhmoba".to_string(),
                full_name: "Le Gia Linh".to_string(),
                phone: "0901234563".to_string(),
                tier: "STANDARD".to_string(),
                main_balance_vnd: 12_000,
                bonus_balance_vnd: 3_000,
                is_locked: false,
                created_at: now - Duration::days(9),
            },
            MemberView {
                id: Uuid::from_u128(0x5555_0000_0000_0000_0000_0000_0000_0004),
                username: "hoangrank".to_string(),
                full_name: "Pham Huy Hoang".to_string(),
                phone: "0901234564".to_string(),
                tier: "STANDARD".to_string(),
                main_balance_vnd: 50_000,
                bonus_balance_vnd: 10_000,
                is_locked: false,
                created_at: now - Duration::days(4),
            },
        ];

        let sessions = vec![
            SessionView {
                id: Uuid::from_u128(0x6666_0000_0000_0000_0000_0000_0000_0001),
                machine_id: machines[0].id,
                machine_code: machines[0].code.clone(),
                member_id: Some(members[0].id),
                member_username: Some(members[0].username.clone()),
                session_type: SessionType::PrepaidMember,
                status: SessionStatus::Active,
                hourly_rate_vnd: 10_000,
                started_at: now - Duration::minutes(42),
                last_billed_at: now,
                ended_at: None,
                total_charged_vnd: 7_000,
            },
            SessionView {
                id: Uuid::from_u128(0x6666_0000_0000_0000_0000_0000_0000_0002),
                machine_id: machines[2].id,
                machine_code: machines[2].code.clone(),
                member_id: None,
                member_username: None,
                session_type: SessionType::PostpaidGuest,
                status: SessionStatus::Active,
                hourly_rate_vnd: 10_000,
                started_at: now - Duration::minutes(25),
                last_billed_at: now,
                ended_at: None,
                total_charged_vnd: 4_200,
            },
            SessionView {
                id: Uuid::from_u128(0x6666_0000_0000_0000_0000_0000_0000_0003),
                machine_id: machines[6].id,
                machine_code: machines[6].code.clone(),
                member_id: Some(members[1].id),
                member_username: Some(members[1].username.clone()),
                session_type: SessionType::PrepaidMember,
                status: SessionStatus::Active,
                hourly_rate_vnd: 15_000,
                started_at: now - Duration::minutes(75),
                last_billed_at: now,
                ended_at: None,
                total_charged_vnd: 18_750,
            },
        ];

        let products = vec![
            ProductView {
                id: Uuid::from_u128(0x7777_0000_0000_0000_0000_0000_0000_0001),
                name: "Sting Strawberry".to_string(),
                category: "DRINK".to_string(),
                price_vnd: 15_000,
                stock_qty: 48,
                is_available: true,
            },
            ProductView {
                id: Uuid::from_u128(0x7777_0000_0000_0000_0000_0000_0000_0002),
                name: "Red Bull".to_string(),
                category: "DRINK".to_string(),
                price_vnd: 18_000,
                stock_qty: 36,
                is_available: true,
            },
            ProductView {
                id: Uuid::from_u128(0x7777_0000_0000_0000_0000_0000_0000_0003),
                name: "Iced Milk Coffee".to_string(),
                category: "DRINK".to_string(),
                price_vnd: 22_000,
                stock_qty: 90,
                is_available: true,
            },
            ProductView {
                id: Uuid::from_u128(0x7777_0000_0000_0000_0000_0000_0000_0004),
                name: "Fried Egg Indomie".to_string(),
                category: "FOOD".to_string(),
                price_vnd: 28_000,
                stock_qty: 30,
                is_available: true,
            },
            ProductView {
                id: Uuid::from_u128(0x7777_0000_0000_0000_0000_0000_0000_0005),
                name: "Beef Instant Noodles".to_string(),
                category: "FOOD".to_string(),
                price_vnd: 35_000,
                stock_qty: 20,
                is_available: true,
            },
            ProductView {
                id: Uuid::from_u128(0x7777_0000_0000_0000_0000_0000_0000_0006),
                name: "Night Gamer Combo".to_string(),
                category: "COMBO".to_string(),
                price_vnd: 40_000,
                stock_qty: 25,
                is_available: true,
            },
        ];

        let orders = vec![OrderView {
            id: Uuid::from_u128(0x8888_0000_0000_0000_0000_0000_0000_0001),
            machine_id: Some(machines[6].id),
            machine_code: Some("VIP-01".to_string()),
            session_id: Some(sessions[2].id),
            member_id: Some(members[1].id),
            payment_method: PaymentMethod::Wallet,
            status: OrderStatus::Pending,
            total_vnd: 43_000,
            note: Some("Less spicy please".to_string()),
            items: vec![
                OrderItemView {
                    product_id: products[3].id,
                    product_name: products[3].name.clone(),
                    qty: 1,
                    unit_price_vnd: 28_000,
                },
                OrderItemView {
                    product_id: products[0].id,
                    product_name: products[0].name.clone(),
                    qty: 1,
                    unit_price_vnd: 15_000,
                },
            ],
            created_at: now - Duration::minutes(3),
        }];

        let transactions = vec![
            WalletTxView {
                id: 1,
                member_id: members[0].id,
                member_username: members[0].username.clone(),
                session_id: None,
                tx_type: TxType::Topup,
                main_delta_vnd: 100_000,
                bonus_delta_vnd: 20_000,
                main_after_vnd: 100_000,
                bonus_after_vnd: 20_000,
                idempotency_key: "seed-topup-1".to_string(),
                note: Some("Opening topup".to_string()),
                created_at: now - Duration::hours(2),
            },
            WalletTxView {
                id: 2,
                member_id: members[1].id,
                member_username: members[1].username.clone(),
                session_id: None,
                tx_type: TxType::Topup,
                main_delta_vnd: 200_000,
                bonus_delta_vnd: 0,
                main_after_vnd: 200_000,
                bonus_after_vnd: 0,
                idempotency_key: "seed-topup-2".to_string(),
                note: Some("VIP counter topup".to_string()),
                created_at: now - Duration::hours(3),
            },
        ];

        let active_shift = Some(ShiftView {
            id: Uuid::from_u128(0x9999_0000_0000_0000_0000_0000_0000_0001),
            cashier_name: "Cashier Demo (Afternoon)".to_string(),
            status: ShiftStatus::Open,
            opened_at: now - Duration::hours(4),
            closed_at: None,
            opening_cash_vnd: 500_000,
            cash_topup_vnd: 300_000,
            cash_fnb_vnd: 45_000,
            cash_guest_vnd: 0,
            expected_cash_vnd: 845_000,
            actual_cash_vnd: None,
            note: None,
        });

        Self {
            branch_name: "NGInternet Cyber Arena - HCM-01 (Demo)".to_string(),
            groups,
            machines,
            members,
            sessions,
            transactions,
            seen_idempotency: HashSet::from([
                "seed-topup-1".to_string(),
                "seed-topup-2".to_string(),
            ]),
            next_tx_id: 3,
            products,
            orders,
            active_shift,
            shift_history: Vec::new(),
        }
    }

    pub fn snapshot(&self, demo_mode: bool) -> FloorSnapshot {
        let active_sessions: Vec<SessionView> = self
            .sessions
            .iter()
            .filter(|s| s.status != SessionStatus::Closed)
            .cloned()
            .collect();

        let mut recent_transactions = self.transactions.clone();
        recent_transactions.sort_by_key(|a| std::cmp::Reverse(a.id));
        recent_transactions.truncate(50);

        let mut orders = self.orders.clone();
        orders.sort_by_key(|a| std::cmp::Reverse(a.created_at));

        FloorSnapshot {
            demo_mode,
            server_time: Utc::now(),
            branch_name: self.branch_name.clone(),
            groups: self.groups.clone(),
            machines: self.machines.clone(),
            members: self.members.clone(),
            active_sessions,
            recent_transactions,
            products: self.products.clone(),
            orders,
            active_shift: self.active_shift.clone(),
            shift_history: self.shift_history.clone(),
        }
    }

    pub fn group_rate_for(&self, group_id: Uuid) -> i64 {
        self.groups
            .iter()
            .find(|g| g.id == group_id)
            .map(|g| g.hourly_rate_vnd)
            .unwrap_or(10_000)
    }

    pub fn create_member(
        &mut self,
        username: String,
        full_name: String,
        phone: String,
        tier: String,
    ) -> Result<MemberView, AppError> {
        let trimmed = username.trim().to_ascii_lowercase();
        if trimmed.len() < 3 {
            return Err(AppError::BadRequest(
                "Username must be at least 3 characters".to_string(),
            ));
        }
        if self.members.iter().any(|m| m.username == trimmed) {
            return Err(AppError::Conflict(format!(
                "Username '{trimmed}' already exists"
            )));
        }
        let norm_tier = if tier.eq_ignore_ascii_case("VIP") {
            "VIP".to_string()
        } else {
            "STANDARD".to_string()
        };
        let member = MemberView {
            id: Uuid::new_v4(),
            username: trimmed,
            full_name: full_name.trim().to_string(),
            phone: phone.trim().to_string(),
            tier: norm_tier,
            main_balance_vnd: 0,
            bonus_balance_vnd: 0,
            is_locked: false,
            created_at: Utc::now(),
        };
        self.members.push(member.clone());
        Ok(member)
    }

    pub fn apply_member_tx(&mut self, input: MemberTxInput) -> Result<WalletTxView, AppError> {
        let MemberTxInput {
            member_id,
            session_id,
            tx_type,
            main_delta_vnd,
            bonus_delta_vnd,
            idempotency_key,
            note,
        } = input;

        if self.seen_idempotency.contains(&idempotency_key)
            && let Some(existing) = self
                .transactions
                .iter()
                .find(|t| t.idempotency_key == idempotency_key)
                .cloned()
        {
            return Ok(existing);
        }

        let member = self
            .members
            .iter_mut()
            .find(|m| m.id == member_id)
            .ok_or_else(|| AppError::NotFound(format!("Member {member_id} not found")))?;

        let new_main = member.main_balance_vnd + main_delta_vnd;
        let new_bonus = member.bonus_balance_vnd + bonus_delta_vnd;
        if new_main < 0 || new_bonus < 0 {
            return Err(AppError::BadRequest(
                "Insufficient member balance".to_string(),
            ));
        }

        member.main_balance_vnd = new_main;
        member.bonus_balance_vnd = new_bonus;
        let username = member.username.clone();

        if tx_type == TxType::Topup
            && main_delta_vnd > 0
            && let Some(shift) = &mut self.active_shift
        {
            shift.cash_topup_vnd += main_delta_vnd;
            shift.expected_cash_vnd += main_delta_vnd;
        }

        let tx = WalletTxView {
            id: self.next_tx_id,
            member_id,
            member_username: username,
            session_id,
            tx_type,
            main_delta_vnd,
            bonus_delta_vnd,
            main_after_vnd: new_main,
            bonus_after_vnd: new_bonus,
            idempotency_key: idempotency_key.clone(),
            note,
            created_at: Utc::now(),
        };
        self.next_tx_id += 1;
        self.seen_idempotency.insert(idempotency_key);
        self.transactions.push(tx.clone());
        Ok(tx)
    }

    pub fn open_guest_session(&mut self, machine_id: Uuid) -> Result<SessionView, AppError> {
        self.ensure_machine_idle_locked(machine_id)?;
        let (machine_code, rate) = {
            let m = self
                .machines
                .iter()
                .find(|m| m.id == machine_id)
                .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?;
            (m.code.clone(), self.group_rate_for(m.group_id))
        };

        if let Some(m) = self.machines.iter_mut().find(|m| m.id == machine_id) {
            m.status = MachineStatus::InUse;
        }

        let now = Utc::now();
        let session = SessionView {
            id: Uuid::new_v4(),
            machine_id,
            machine_code,
            member_id: None,
            member_username: None,
            session_type: SessionType::PostpaidGuest,
            status: SessionStatus::Active,
            hourly_rate_vnd: rate,
            started_at: now,
            last_billed_at: now,
            ended_at: None,
            total_charged_vnd: 0,
        };
        self.sessions.push(session.clone());
        Ok(session)
    }

    pub fn open_member_session(
        &mut self,
        machine_id: Uuid,
        member_id: Uuid,
    ) -> Result<SessionView, AppError> {
        self.ensure_machine_idle_locked(machine_id)?;
        if self
            .sessions
            .iter()
            .any(|s| s.status != SessionStatus::Closed && s.member_id == Some(member_id))
        {
            return Err(AppError::Conflict(
                "Member already has an active session on another workstation".to_string(),
            ));
        }

        let member = self
            .members
            .iter()
            .find(|m| m.id == member_id)
            .ok_or_else(|| AppError::NotFound("Member not found".to_string()))?
            .clone();

        if member.is_locked {
            return Err(AppError::BadRequest("Member account is locked".to_string()));
        }
        if member.main_balance_vnd + member.bonus_balance_vnd <= 0 {
            return Err(AppError::BadRequest(
                "Member balance is zero; top up before starting session".to_string(),
            ));
        }

        let (machine_code, rate) = {
            let m = self
                .machines
                .iter()
                .find(|m| m.id == machine_id)
                .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?;
            (m.code.clone(), self.group_rate_for(m.group_id))
        };

        if let Some(m) = self.machines.iter_mut().find(|m| m.id == machine_id) {
            m.status = MachineStatus::InUse;
        }

        let now = Utc::now();
        let session = SessionView {
            id: Uuid::new_v4(),
            machine_id,
            machine_code,
            member_id: Some(member.id),
            member_username: Some(member.username),
            session_type: SessionType::PrepaidMember,
            status: SessionStatus::Active,
            hourly_rate_vnd: rate,
            started_at: now,
            last_billed_at: now,
            ended_at: None,
            total_charged_vnd: 0,
        };
        self.sessions.push(session.clone());
        Ok(session)
    }

    pub fn transfer_session(
        &mut self,
        session_id: Uuid,
        target_machine_id: Uuid,
    ) -> Result<(SessionView, Uuid), AppError> {
        let idx = self
            .sessions
            .iter()
            .position(|s| s.id == session_id && s.status == SessionStatus::Active)
            .ok_or_else(|| AppError::NotFound("Active session not found".to_string()))?;

        let source_machine_id = self.sessions[idx].machine_id;
        if source_machine_id == target_machine_id {
            return Ok((self.sessions[idx].clone(), source_machine_id));
        }

        self.ensure_machine_idle_locked(target_machine_id)?;

        let (target_code, target_rate) = {
            let target = self
                .machines
                .iter()
                .find(|m| m.id == target_machine_id)
                .ok_or_else(|| AppError::NotFound("Target machine not found".to_string()))?;
            (target.code.clone(), self.group_rate_for(target.group_id))
        };

        for m in &mut self.machines {
            if m.id == source_machine_id {
                m.status = MachineStatus::Locked;
            } else if m.id == target_machine_id {
                m.status = MachineStatus::InUse;
            }
        }

        self.sessions[idx].machine_id = target_machine_id;
        self.sessions[idx].machine_code = target_code;
        self.sessions[idx].hourly_rate_vnd = target_rate;

        Ok((self.sessions[idx].clone(), source_machine_id))
    }

    pub fn close_session(&mut self, session_id: Uuid) -> Result<SessionView, AppError> {
        let idx = self
            .sessions
            .iter()
            .position(|s| s.id == session_id && s.status != SessionStatus::Closed)
            .ok_or_else(|| AppError::NotFound("Active session not found".to_string()))?;

        let now = Utc::now();
        let machine_id = self.sessions[idx].machine_id;
        let session_type = self.sessions[idx].session_type;
        let total = self.sessions[idx].total_charged_vnd;

        self.sessions[idx].status = SessionStatus::Closed;
        self.sessions[idx].ended_at = Some(now);

        if let Some(m) = self.machines.iter_mut().find(|m| m.id == machine_id)
            && m.status == MachineStatus::InUse
        {
            m.status = MachineStatus::Locked;
        }

        if session_type == SessionType::PostpaidGuest
            && total > 0
            && let Some(shift) = &mut self.active_shift
        {
            shift.cash_guest_vnd += total;
            shift.expected_cash_vnd += total;
        }

        Ok(self.sessions[idx].clone())
    }

    pub fn place_order(
        &mut self,
        machine_id: Option<Uuid>,
        payment_method: PaymentMethod,
        items_req: Vec<(Uuid, i32)>,
        idempotency_key: String,
        note: Option<String>,
    ) -> Result<OrderView, AppError> {
        if items_req.is_empty() {
            return Err(AppError::BadRequest(
                "Order must contain at least one item".to_string(),
            ));
        }

        if let Some(existing) = self
            .orders
            .iter()
            .find(|o| {
                o.status != OrderStatus::Cancelled
                    && self.seen_idempotency.contains(&idempotency_key)
            })
            .cloned()
        {
            let _ = existing;
        }
        if self.seen_idempotency.contains(&idempotency_key) {
            return Err(AppError::Conflict(
                "Duplicate order idempotency key".to_string(),
            ));
        }

        let mut total_vnd = 0_i64;
        let mut order_items = Vec::with_capacity(items_req.len());
        let mut requested_qty_by_product: HashMap<Uuid, i32> = HashMap::new();
        for (pid, qty) in &items_req {
            if *qty <= 0 {
                return Err(AppError::BadRequest(
                    "Item quantity must be positive".to_string(),
                ));
            }
            *requested_qty_by_product.entry(*pid).or_insert(0) += *qty;
        }

        for (pid, total_qty) in &requested_qty_by_product {
            let prod = self
                .products
                .iter()
                .find(|p| p.id == *pid && p.is_available)
                .ok_or_else(|| AppError::NotFound(format!("Product {pid} unavailable")))?;
            if prod.stock_qty < *total_qty {
                return Err(AppError::Conflict(format!(
                    "Insufficient stock for '{}'",
                    prod.name
                )));
            }
        }

        for (pid, qty) in items_req {
            let prod = self
                .products
                .iter_mut()
                .find(|p| p.id == pid)
                .ok_or_else(|| AppError::NotFound(format!("Product {pid} not found")))?;
            prod.stock_qty -= qty;
            total_vnd += prod.price_vnd * i64::from(qty);
            order_items.push(OrderItemView {
                product_id: prod.id,
                product_name: prod.name.clone(),
                qty,
                unit_price_vnd: prod.price_vnd,
            });
        }

        let (machine_code, session_id, member_id) = if let Some(mid) = machine_id {
            let mcode = self
                .machines
                .iter()
                .find(|m| m.id == mid)
                .map(|m| m.code.clone())
                .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?;
            let active = self
                .sessions
                .iter()
                .find(|s| s.machine_id == mid && s.status == SessionStatus::Active);
            (
                Some(mcode),
                active.map(|s| s.id),
                active.and_then(|s| s.member_id),
            )
        } else {
            (None, None, None)
        };

        if payment_method == PaymentMethod::Wallet {
            let mid = member_id.ok_or_else(|| {
                AppError::BadRequest(
                    "WALLET payment requires an active member session on the selected machine"
                        .to_string(),
                )
            })?;
            let (main_delta, bonus_delta) = self.compute_member_deduction(mid, total_vnd)?;
            self.apply_member_tx(MemberTxInput {
                member_id: mid,
                session_id,
                tx_type: TxType::FnbPurchase,
                main_delta_vnd: main_delta,
                bonus_delta_vnd: bonus_delta,
                idempotency_key: format!("order:{idempotency_key}"),
                note: Some("F&B POS order".to_string()),
            })?;
        } else if payment_method == PaymentMethod::Cash {
            if let Some(shift) = &mut self.active_shift {
                shift.cash_fnb_vnd += total_vnd;
                shift.expected_cash_vnd += total_vnd;
            }
        } else if payment_method == PaymentMethod::SessionTab {
            let sid = session_id.ok_or_else(|| {
                AppError::BadRequest("SESSION_TAB requires an active session".to_string())
            })?;
            if let Some(s) = self.sessions.iter_mut().find(|s| s.id == sid) {
                s.total_charged_vnd += total_vnd;
            }
        }

        self.seen_idempotency.insert(idempotency_key);
        let order = OrderView {
            id: Uuid::new_v4(),
            machine_id,
            machine_code,
            session_id,
            member_id,
            payment_method,
            status: OrderStatus::Pending,
            total_vnd,
            note,
            items: order_items,
            created_at: Utc::now(),
        };
        self.orders.push(order.clone());
        Ok(order)
    }

    pub fn update_order_status(
        &mut self,
        order_id: Uuid,
        status: OrderStatus,
    ) -> Result<OrderView, AppError> {
        let order = self
            .orders
            .iter_mut()
            .find(|o| o.id == order_id)
            .ok_or_else(|| AppError::NotFound("Order not found".to_string()))?;
        order.status = status;
        Ok(order.clone())
    }

    pub fn open_shift(
        &mut self,
        cashier_name: String,
        opening_cash_vnd: i64,
    ) -> Result<ShiftView, AppError> {
        if self.active_shift.is_some() {
            return Err(AppError::Conflict(
                "An open shift already exists; close it before opening a new one".to_string(),
            ));
        }
        if opening_cash_vnd < 0 {
            return Err(AppError::BadRequest(
                "Opening cash cannot be negative".to_string(),
            ));
        }
        let shift = ShiftView {
            id: Uuid::new_v4(),
            cashier_name: cashier_name.trim().to_string(),
            status: ShiftStatus::Open,
            opened_at: Utc::now(),
            closed_at: None,
            opening_cash_vnd,
            cash_topup_vnd: 0,
            cash_fnb_vnd: 0,
            cash_guest_vnd: 0,
            expected_cash_vnd: opening_cash_vnd,
            actual_cash_vnd: None,
            note: None,
        };
        self.active_shift = Some(shift.clone());
        Ok(shift)
    }

    pub fn close_shift(
        &mut self,
        actual_cash_vnd: i64,
        note: Option<String>,
    ) -> Result<ShiftView, AppError> {
        if actual_cash_vnd < 0 {
            return Err(AppError::BadRequest(
                "Actual cash cannot be negative".to_string(),
            ));
        }
        let mut shift = self
            .active_shift
            .take()
            .ok_or_else(|| AppError::NotFound("No active shift is open".to_string()))?;
        shift.status = ShiftStatus::Closed;
        shift.closed_at = Some(Utc::now());
        shift.actual_cash_vnd = Some(actual_cash_vnd);
        shift.note = note;
        self.shift_history.insert(0, shift.clone());
        Ok(shift)
    }

    /// Runs one billing tick across all ACTIVE sessions.
    pub fn process_billing_tick(&mut self, now: DateTime<Utc>) -> BillingTickOutcome {
        let mut updated = false;
        let mut locked_machines = Vec::new();
        let mut balance_syncs = Vec::new();

        let active_indices: Vec<usize> = self
            .sessions
            .iter()
            .enumerate()
            .filter_map(|(i, s)| (s.status == SessionStatus::Active).then_some(i))
            .collect();

        for idx in active_indices {
            let elapsed_secs = (now - self.sessions[idx].last_billed_at).num_seconds();
            if elapsed_secs <= 0 {
                continue;
            }
            let charge = compute_tick_charge_vnd(self.sessions[idx].hourly_rate_vnd, elapsed_secs);
            if charge <= 0 {
                continue;
            }

            let session_id = self.sessions[idx].id;
            let machine_id = self.sessions[idx].machine_id;
            let rate = self.sessions[idx].hourly_rate_vnd;

            match self.sessions[idx].session_type {
                SessionType::PostpaidGuest => {
                    self.sessions[idx].total_charged_vnd += charge;
                    self.sessions[idx].last_billed_at = now;
                    updated = true;
                }
                SessionType::PrepaidMember => {
                    let Some(member_id) = self.sessions[idx].member_id else {
                        continue;
                    };
                    let Some(member) = self.members.iter().find(|m| m.id == member_id).cloned()
                    else {
                        continue;
                    };
                    let total_avail = member.main_balance_vnd + member.bonus_balance_vnd;
                    let actual_charge = charge.min(total_avail);
                    if actual_charge > 0 {
                        let (main_delta, bonus_delta) = deduct_bonus_then_main(
                            member.main_balance_vnd,
                            member.bonus_balance_vnd,
                            actual_charge,
                        );
                        let key = format!("tick:{session_id}:{}", now.timestamp());
                        let _ = self.apply_member_tx(MemberTxInput {
                            member_id,
                            session_id: Some(session_id),
                            tx_type: TxType::SessionCharge,
                            main_delta_vnd: main_delta,
                            bonus_delta_vnd: bonus_delta,
                            idempotency_key: key,
                            note: Some("Session tick".to_string()),
                        });
                        self.sessions[idx].total_charged_vnd += actual_charge;
                    }
                    self.sessions[idx].last_billed_at = now;
                    updated = true;

                    let after = self
                        .members
                        .iter()
                        .find(|m| m.id == member_id)
                        .map(|m| (m.main_balance_vnd, m.bonus_balance_vnd))
                        .unwrap_or((0, 0));

                    if after.0 + after.1 <= 0 {
                        self.sessions[idx].status = SessionStatus::Closed;
                        self.sessions[idx].ended_at = Some(now);
                        if let Some(m) = self.machines.iter_mut().find(|m| m.id == machine_id) {
                            m.status = MachineStatus::Locked;
                        }
                        locked_machines.push((machine_id, "OUT_OF_BALANCE".to_string()));
                    } else {
                        let est_mins = if rate > 0 {
                            ((after.0 + after.1) * 60) / rate
                        } else {
                            0
                        };
                        balance_syncs.push((machine_id, after.0, after.1, est_mins));
                    }
                }
            }
        }

        BillingTickOutcome {
            updated,
            locked_machines,
            balance_syncs,
        }
    }

    fn ensure_machine_idle_locked(&self, machine_id: Uuid) -> Result<(), AppError> {
        let machine = self
            .machines
            .iter()
            .find(|m| m.id == machine_id)
            .ok_or_else(|| AppError::NotFound("Machine not found".to_string()))?;
        if machine.status != MachineStatus::Locked {
            return Err(AppError::Conflict(format!(
                "Machine {} must be LOCKED (current: {:?})",
                machine.code, machine.status
            )));
        }
        if self
            .sessions
            .iter()
            .any(|s| s.machine_id == machine_id && s.status != SessionStatus::Closed)
        {
            return Err(AppError::Conflict(format!(
                "Machine {} already has an active session",
                machine.code
            )));
        }
        Ok(())
    }

    fn compute_member_deduction(
        &self,
        member_id: Uuid,
        amount: i64,
    ) -> Result<(i64, i64), AppError> {
        let member = self
            .members
            .iter()
            .find(|m| m.id == member_id)
            .ok_or_else(|| AppError::NotFound("Member not found".to_string()))?;
        if member.main_balance_vnd + member.bonus_balance_vnd < amount {
            return Err(AppError::BadRequest(
                "Insufficient wallet balance for F&B order".to_string(),
            ));
        }
        Ok(deduct_bonus_then_main(
            member.main_balance_vnd,
            member.bonus_balance_vnd,
            amount,
        ))
    }
}

pub fn compute_tick_charge_vnd(hourly_rate_vnd: i64, elapsed_secs: i64) -> i64 {
    if hourly_rate_vnd <= 0 || elapsed_secs <= 0 {
        return 0;
    }
    ((hourly_rate_vnd * elapsed_secs) / 3600).max(1)
}

/// Deducts bonus balance first, then spills any remaining charge into main balance.
pub fn deduct_bonus_then_main(
    main_balance_vnd: i64,
    bonus_balance_vnd: i64,
    charge_vnd: i64,
) -> (i64, i64) {
    let from_bonus = charge_vnd.min(bonus_balance_vnd);
    let remaining = charge_vnd - from_bonus;
    let from_main = remaining.min(main_balance_vnd);
    (-from_main, -from_bonus)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deducts_bonus_balance_before_main() {
        let (main_d, bonus_d) = deduct_bonus_then_main(50_000, 15_000, 20_000);
        assert_eq!(bonus_d, -15_000);
        assert_eq!(main_d, -5_000);
    }

    #[test]
    fn topup_is_idempotent_by_key() {
        let mut store = DemoStore::seeded();
        let member_id = store.members[0].id;
        let before = store.members[0].main_balance_vnd;

        let tx1 = store
            .apply_member_tx(MemberTxInput {
                member_id,
                session_id: None,
                tx_type: TxType::Topup,
                main_delta_vnd: 50_000,
                bonus_delta_vnd: 5_000,
                idempotency_key: "idem-topup-abc".to_string(),
                note: None,
            })
            .expect("first topup succeeds");
        let tx2 = store
            .apply_member_tx(MemberTxInput {
                member_id,
                session_id: None,
                tx_type: TxType::Topup,
                main_delta_vnd: 50_000,
                bonus_delta_vnd: 5_000,
                idempotency_key: "idem-topup-abc".to_string(),
                note: None,
            })
            .expect("duplicate key returns cached tx");

        assert_eq!(tx1.id, tx2.id);
        assert_eq!(store.members[0].main_balance_vnd, before + 50_000);
    }

    #[test]
    fn billing_tick_auto_locks_when_prepaid_hits_zero() {
        let mut store = DemoStore::seeded();
        let machine_id = store.machines[1].id; // MAY-02 (LOCKED)
        let member_id = store.members[2].id; // linhmoba (12k main + 3k bonus = 15k)
        store.members[2].main_balance_vnd = 10;
        store.members[2].bonus_balance_vnd = 0;

        let session = store
            .open_member_session(machine_id, member_id)
            .expect("session opened");
        let tick_time = session.last_billed_at + Duration::seconds(60);
        let outcome = store.process_billing_tick(tick_time);

        assert!(outcome.updated);
        assert_eq!(outcome.locked_machines.len(), 1);
        assert_eq!(outcome.locked_machines[0].0, machine_id);
        assert_eq!(store.machines[1].status, MachineStatus::Locked);
        assert_eq!(store.members[2].main_balance_vnd, 0);
    }

    #[test]
    fn transfer_rejects_busy_machine_and_moves_to_locked_machine() {
        let mut store = DemoStore::seeded();
        let active_session_id = store.sessions[0].id;
        let busy_machine_id = store.machines[2].id; // MAY-03 (IN_USE)
        let free_machine_id = store.machines[1].id; // MAY-02 (LOCKED)

        assert!(
            store
                .transfer_session(active_session_id, busy_machine_id)
                .is_err()
        );

        let (moved, old_id) = store
            .transfer_session(active_session_id, free_machine_id)
            .expect("transfer to LOCKED machine succeeds");
        assert_eq!(moved.machine_id, free_machine_id);
        assert_eq!(
            store
                .machines
                .iter()
                .find(|m| m.id == old_id)
                .unwrap()
                .status,
            MachineStatus::Locked
        );
        assert_eq!(
            store
                .machines
                .iter()
                .find(|m| m.id == free_machine_id)
                .unwrap()
                .status,
            MachineStatus::InUse
        );
    }
}
