alter table public.ce_game_accounts
  add column if not exists vip_until timestamptz;

do $$
declare
  v text;
  old_mining text := ' * case when a.premium_until is not null and a.premium_until > v_now then 1.5 else 1 end;';
  new_mining text := ' * case when a.premium_until is not null and a.premium_until > v_now then 1.5 else 1 end'
    || ' * case when a.vip_until is not null and a.vip_until > v_now then 2 else 1 end;';
  old_energy text := '* case when a.premium_until is not null and a.premium_until > v_now then 3 else 1 end;';
  new_energy text := '* case when (a.premium_until is not null and a.premium_until > v_now)'
    || ' or (a.vip_until is not null and a.vip_until > v_now) then 3 else 1 end;';
  old_vip text := 'update public.ce_game_accounts set premium_until = greatest(coalesce(premium_until, v_now), v_now) + interval ''7 days'',';
  new_vip text := 'update public.ce_game_accounts set vip_until = greatest(coalesce(vip_until, v_now), v_now) + interval ''7 days'',';
begin
  select pg_get_functiondef('public.ce_game_engine(bigint,text,integer)'::regprocedure) into v;
  if position(old_mining in v)=0 or position(old_energy in v)=0 then
    raise exception 'game_engine_vip_patch_anchor_missing';
  end if;
  v := replace(v, old_mining, new_mining);
  v := replace(v, old_energy, new_energy);
  v := replace(v, '''premium_until'',a.premium_until,', '''premium_until'',a.premium_until,''vip_until'',a.vip_until,');
  execute v;

  select pg_get_functiondef('public.ce_apply_paid_order(bigint,bigint)'::regprocedure) into v;
  if position(old_vip in v)=0 then raise exception 'apply_order_vip_patch_anchor_missing'; end if;
  v := replace(v, old_vip, new_vip);
  v := replace(v, '''premium_until'', v_account.premium_until,', '''premium_until'', v_account.premium_until, ''vip_until'', v_account.vip_until,');
  execute v;
end $$;
