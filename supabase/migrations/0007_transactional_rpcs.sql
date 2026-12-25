-- 0007_transactional_rpcs.sql
-- Internal ACID transactional procedures invoked by the Rust Core Server.

CREATE OR REPLACE FUNCTION private.fn_apply_member_tx(
  p_member_id uuid,
  p_session_id uuid,
  p_tx_type text,
  p_main_delta_vnd bigint,
  p_bonus_delta_vnd bigint,
  p_idempotency_key text,
  p_actor_id uuid,
  p_note text DEFAULT NULL
)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing public.wallet_transactions;
  v_member public.members;
  v_new_main bigint;
  v_new_bonus bigint;
  v_inserted public.wallet_transactions;
BEGIN
  SELECT * INTO v_existing
  FROM public.wallet_transactions
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN v_existing;
  END IF;

  SELECT * INTO v_member
  FROM public.members
  WHERE id = p_member_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Member % not found', p_member_id;
  END IF;

  v_new_main := v_member.main_balance_vnd + p_main_delta_vnd;
  v_new_bonus := v_member.bonus_balance_vnd + p_bonus_delta_vnd;

  IF v_new_main < 0 OR v_new_bonus < 0 THEN
    RAISE EXCEPTION 'Insufficient balance for member % (main_after=%, bonus_after=%)',
      p_member_id, v_new_main, v_new_bonus;
  END IF;

  UPDATE public.members
  SET main_balance_vnd = v_new_main,
      bonus_balance_vnd = v_new_bonus
  WHERE id = p_member_id;

  INSERT INTO public.wallet_transactions (
    branch_id,
    member_id,
    session_id,
    tx_type,
    main_delta_vnd,
    bonus_delta_vnd,
    main_after_vnd,
    bonus_after_vnd,
    idempotency_key,
    created_by,
    note
  )
  VALUES (
    v_member.branch_id,
    p_member_id,
    p_session_id,
    p_tx_type,
    p_main_delta_vnd,
    p_bonus_delta_vnd,
    v_new_main,
    v_new_bonus,
    p_idempotency_key,
    p_actor_id,
    p_note
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

CREATE OR REPLACE FUNCTION private.fn_transfer_session(
  p_session_id uuid,
  p_target_machine_id uuid,
  p_actor_id uuid
)
RETURNS public.sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_session public.sessions;
  v_source_machine_id uuid;
  v_target_machine public.machines;
  v_updated public.sessions;
BEGIN
  SELECT * INTO v_session
  FROM public.sessions
  WHERE id = p_session_id
  FOR UPDATE;

  IF NOT FOUND OR v_session.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Session % is not active', p_session_id;
  END IF;

  v_source_machine_id := v_session.machine_id;
  IF v_source_machine_id = p_target_machine_id THEN
    RETURN v_session;
  END IF;

  -- Acquire locks in deterministic UUID order to prevent deadlocks under concurrent transfers.
  PERFORM 1
  FROM public.machines
  WHERE id IN (v_source_machine_id, p_target_machine_id)
  ORDER BY id
  FOR UPDATE;

  SELECT * INTO v_target_machine
  FROM public.machines
  WHERE id = p_target_machine_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target machine % not found', p_target_machine_id;
  END IF;

  IF v_target_machine.branch_id <> v_session.branch_id THEN
    RAISE EXCEPTION 'Cross-branch machine transfer is not permitted';
  END IF;

  IF v_target_machine.status <> 'LOCKED' THEN
    RAISE EXCEPTION 'Target machine % must be LOCKED before transfer (current=%)',
      p_target_machine_id, v_target_machine.status;
  END IF;

  UPDATE public.machines
  SET status = 'LOCKED'
  WHERE id = v_source_machine_id;

  UPDATE public.machines
  SET status = 'IN_USE'
  WHERE id = p_target_machine_id;

  UPDATE public.sessions
  SET machine_id = p_target_machine_id
  WHERE id = p_session_id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (branch_id, actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_session.branch_id,
    p_actor_id,
    'SESSION_TRANSFER',
    'session',
    p_session_id::text,
    jsonb_build_object(
      'from_machine_id', v_source_machine_id,
      'to_machine_id', p_target_machine_id
    )
  );

  RETURN v_updated;
END;
$$;

REVOKE EXECUTE ON FUNCTION private.fn_apply_member_tx(uuid, uuid, text, bigint, bigint, text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION private.fn_transfer_session(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
