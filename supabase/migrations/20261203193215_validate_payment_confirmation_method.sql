create or replace function public.ce_confirm_paid_order(
  p_tg_id bigint, p_order_id bigint, p_method text, p_price numeric, p_charge_id text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_order public.ce_orders;
  v_now timestamptz := clock_timestamp();
begin
  if p_tg_id is null or p_order_id is null or p_method is null
     or p_method not in ('stars','gram') or p_price is null
     or p_charge_id is null or length(p_charge_id)=0 then
    raise exception 'bad_payment_confirmation';
  end if;
  select * into v_order from public.ce_orders where id=p_order_id and tg_id=p_tg_id for update;
  if not found then return jsonb_build_object('ok',false,'reason','order_not_found'); end if;
  if v_order.method <> p_method or v_order.price <> p_price then
    return jsonb_build_object('ok',false,'reason','payment_mismatch');
  end if;
  if v_order.status in ('paid','claimed') then
    if v_order.charge_id=p_charge_id then return jsonb_build_object('ok',true,'already_paid',true); end if;
    return jsonb_build_object('ok',false,'reason','already_confirmed_differently');
  end if;
  if v_order.status <> 'created' then return jsonb_build_object('ok',false,'reason','order_not_open'); end if;
  update public.ce_orders set status='paid',paid_at=v_now,charge_id=p_charge_id
  where id=p_order_id and tg_id=p_tg_id and status='created';
  if not found then return jsonb_build_object('ok',false,'reason','order_confirmation_race'); end if;
  if v_order.item <> 'walletFee' then
    insert into public.ce_first_deposit_bonus(tg_id,order_id,granted_at)
    values(p_tg_id,p_order_id,null) on conflict(tg_id) do nothing;
  end if;
  return jsonb_build_object('ok',true,'already_paid',false,'order_id',p_order_id);
end;
$function$;
