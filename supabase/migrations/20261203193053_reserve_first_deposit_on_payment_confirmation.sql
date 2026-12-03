alter table public.ce_first_deposit_bonus
  alter column granted_at drop default,
  alter column granted_at drop not null;

insert into public.ce_first_deposit_bonus(tg_id, order_id, granted_at)
select distinct on (tg_id) tg_id, id, coalesce(paid_at, created_at)
from public.ce_orders
where item <> 'walletFee' and status in ('paid','claimed')
order by tg_id, coalesce(paid_at, created_at), id
on conflict (tg_id) do nothing;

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
  if p_tg_id is null or p_order_id is null or p_method not in ('stars','gram')
     or p_price is null or p_charge_id is null or length(p_charge_id)=0 then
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

revoke all on function public.ce_confirm_paid_order(bigint,bigint,text,numeric,text) from public, anon, authenticated;
grant execute on function public.ce_confirm_paid_order(bigint,bigint,text,numeric,text) to service_role;

create or replace function public.ce_apply_paid_order(p_tg_id bigint, p_order_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_order public.ce_orders;
  v_account public.ce_game_accounts;
  v_state jsonb;
  v_now timestamptz := clock_timestamp();
  v_reward jsonb := '{}'::jsonb;
  v_message text := '';
begin
  if p_tg_id is null or p_order_id is null then raise exception 'bad_request'; end if;
  select * into v_order from public.ce_orders where id=p_order_id and tg_id=p_tg_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_order.status='claimed' then
    select * into v_account from public.ce_game_accounts where tg_id=p_tg_id;
    return jsonb_build_object('ok',true,'already_applied',true,'order_id',p_order_id,
      'coins',v_account.coins,'energy',v_account.energy,'max_energy',v_account.max_energy);
  end if;
  if v_order.status<>'paid' then raise exception 'order_not_paid'; end if;
  select * into v_account from public.ce_game_accounts where tg_id=p_tg_id for update;
  if not found or v_account.migration_status<>'approved' then raise exception 'game_account_not_approved'; end if;
  case v_order.item
    when 'pack05' then update public.ce_game_accounts set coins=coins+200000000,updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('coins',200000000); v_message:='+200 млн монет';
    when 'pack1' then update public.ce_game_accounts set coins=coins+450000000,updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('coins',450000000); v_message:='+450 млн монет';
    when 'pack2' then update public.ce_game_accounts set coins=coins+1000000000,updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('coins',1000000000); v_message:='+1 млрд монет';
    when 'coinPack' then update public.ce_game_accounts set coins=coins+10000000000,updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('coins',10000000000); v_message:='+10 млрд монет';
    when 'energyBoost' then update public.ce_game_accounts set energy_boost_until=greatest(coalesce(energy_boost_until,v_now),v_now)+interval '24 hours',updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('energyBoostHours',24); v_message:='x5 восстановление энергии на 24 часа';
    when 'premiumBoost' then update public.ce_game_accounts set premium_until=greatest(coalesce(premium_until,v_now),v_now)+interval '30 days',updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('premiumDays',30); v_message:='Премиум на 30 дней';
    when 'vip7' then update public.ce_game_accounts set premium_until=greatest(coalesce(premium_until,v_now),v_now)+interval '7 days',updated_at=v_now where tg_id=p_tg_id returning * into v_account; v_reward:=jsonb_build_object('premiumDays',7,'vip',1); v_message:='VIP на 7 дней';
    when 'walletFee' then
      insert into public.ce_state(tg_id,state) values(p_tg_id,'{}'::jsonb) on conflict(tg_id) do nothing;
      update public.ce_state set state=jsonb_set(jsonb_set(coalesce(state,'{}'::jsonb),'{walletFeePaid}','true'::jsonb,true),'{walletFeePaidAt}',to_jsonb((extract(epoch from v_now)*1000)::bigint),true),updated_at=v_now where tg_id=p_tg_id;
      v_reward:=jsonb_build_object('walletFee',1); v_message:='Кошелёк активирован';
    else raise exception 'unknown_order_item';
  end case;

  perform 1 from public.ce_first_deposit_bonus
  where tg_id=p_tg_id and order_id=p_order_id and granted_at is null for update;
  if found then
    update public.ce_game_accounts set coins=coins+100000000,updated_at=v_now where tg_id=p_tg_id returning * into v_account;
    update public.ce_first_deposit_bonus set granted_at=v_now where tg_id=p_tg_id and order_id=p_order_id and granted_at is null;
    if found then
      v_reward:=v_reward || jsonb_build_object('firstDepositBonus',100000000);
      v_message:=v_message || ' +100 млн бонус за первый донат';
    end if;
  end if;

  update public.ce_orders set status='claimed',claimed_at=v_now where id=p_order_id and tg_id=p_tg_id and status='paid';
  if not found then raise exception 'order_claim_race'; end if;
  select state into v_state from public.ce_state where tg_id=p_tg_id;
  return jsonb_build_object('ok',true,'already_applied',false,'order_id',p_order_id,'item',v_order.item,
    'message',v_message,'reward',v_reward,'coins',v_account.coins,'energy',v_account.energy,
    'max_energy',v_account.max_energy,'energy_boost_until',v_account.energy_boost_until,
    'premium_until',v_account.premium_until,'wallet_fee_paid',coalesce((v_state->>'walletFeePaid')::boolean,false));
end;
$function$;
