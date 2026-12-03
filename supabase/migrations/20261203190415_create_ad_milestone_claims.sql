create table if not exists public.ce_ad_milestone_claims (
  tg_id bigint not null references public.ce_game_accounts(tg_id) on delete cascade,
  day_key date not null,
  milestone smallint not null check (milestone in (3,5,10)),
  reward numeric not null check (reward > 0),
  created_at timestamptz not null default now(),
  primary key (tg_id,day_key,milestone)
);
alter table public.ce_ad_milestone_claims enable row level security;
revoke all on public.ce_ad_milestone_claims from anon, authenticated;
grant all on public.ce_ad_milestone_claims to service_role;
comment on table public.ce_ad_milestone_claims is 'Server-authoritative once-per-day rewards for verified daily rewarded-ad milestones.';
