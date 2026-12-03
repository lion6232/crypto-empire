-- Apply the additional 15% GPU mining reduction (0.7 -> 0.595),
-- and grant one-time daily ad milestone bonuses after verified daily ad claims.
do $x$
declare v text;
begin
  v := pg_get_functiondef('public.ce_game_engine(bigint,text,integer)'::regprocedure);
  if position('0.7 * 2.67275' in v)>0 then
    v := replace(v,'0.7 * 2.67275','0.595 * 2.67275');
    execute v;
  elsif position('0.595 * 2.67275' in v)=0 then
    raise exception 'GPU rate expression not recognized';
  end if;

  v := pg_get_functiondef('public.ce_claim_ad_reward(bigint,text)'::regprocedure);
  if position('v_milestone_bonus numeric:=0;' in v)=0 then
    if position('v_total integer:=0;' in v)=0 or position('select count(*) into v_total from public.ce_ad_reward_claims where tg_id=p_tg_id;' in v)=0 then
      raise exception 'Ad reward function structure not recognized';
    end if;
    v := replace(v,'v_total integer:=0;','v_total integer:=0; v_milestone_bonus numeric:=0; v_milestone integer; v_milestone_reward numeric; v_inserted integer:=0; v_m record; v_milestones jsonb:=''[]''::jsonb;');
    v := replace(v,'select count(*) into v_total from public.ce_ad_reward_claims where tg_id=p_tg_id;','select count(*) into v_total from public.ce_ad_reward_claims where tg_id=p_tg_id; for v_m in select * from (values (3,100000::numeric),(5,250000::numeric),(10,500000::numeric)) as m(milestone,reward) loop v_milestone:=v_m.milestone; v_milestone_reward:=v_m.reward; if v_daily_views>=v_milestone then insert into public.ce_ad_milestone_claims(tg_id,day_key,milestone,reward) values(p_tg_id,v_day,v_milestone,v_milestone_reward) on conflict(tg_id,day_key,milestone) do nothing; get diagnostics v_inserted=row_count; if v_inserted>0 then v_milestone_bonus:=v_milestone_bonus+v_milestone_reward; v_milestones:=v_milestones||jsonb_build_array(jsonb_build_object(''milestone'',v_milestone,''reward'',v_milestone_reward)); end if; end if; end loop; if v_milestone_bonus>0 then update public.ce_game_accounts set coins=coins+v_milestone_bonus,updated_at=v_now where tg_id=p_tg_id returning * into v_account; end if;');
    v := replace(v,'''uses_today'',v_uses,''daily_ad_views'',v_daily_views','''uses_today'',v_uses,''milestone_bonus'',v_milestone_bonus,''milestones'',v_milestones,''daily_ad_views'',v_daily_views');
    if position('v_milestone_bonus numeric:=0;' in v)=0 or position('''milestone_bonus'',v_milestone_bonus' in v)=0 then raise exception 'Ad milestone patch verification failed'; end if;
    execute v;
  end if;
end
$x$;
