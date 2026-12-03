create table if not exists public.ce_gpu_rate_config (
 singleton boolean primary key default true check (singleton),
 effective_at timestamptz not null
);
alter table public.ce_gpu_rate_config enable row level security;
revoke all on public.ce_gpu_rate_config from anon, authenticated;
grant all on public.ce_gpu_rate_config to service_role;
insert into public.ce_gpu_rate_config(singleton,effective_at)
values(true,clock_timestamp())
on conflict(singleton) do nothing;

do $x$
declare v text;
begin
 v:=pg_get_functiondef('public.ce_game_engine(bigint,text,integer)'::regprocedure);
 if position('case when g.started_at < (select effective_at from public.ce_gpu_rate_config where singleton=true) then 0.7 else 0.595 end' in v)=0 then
   if position('0.595 * 2.67275' in v)=0 then raise exception 'Current GPU rate expression not found'; end if;
   v:=replace(v,'0.595 * 2.67275','(case when g.started_at < (select effective_at from public.ce_gpu_rate_config where singleton=true) then 0.7 else 0.595 end) * 2.67275');
 end if;
 if position('gpu_rate_effective_at' in v)=0 then
   v:=replace(v,'''auto_miner_until'',a.auto_miner_until', '''auto_miner_until'',a.auto_miner_until,''gpu_rate_effective_at'',(select effective_at from public.ce_gpu_rate_config where singleton=true)');
 end if;
 if position('gpu_rate_effective_at' in v)=0 then raise exception 'Could not add effective timestamp to game response'; end if;
 execute v;
end
$x$;
