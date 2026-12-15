-- Scale wave 2: server-side rate limiting (fixed-window counters) for public actions.
-- No external Redis needed at pilot scale: one atomic upsert per hit.
create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);
alter table rate_limits enable row level security;
revoke all on rate_limits from anon, authenticated;
grant select, insert, update, delete on rate_limits to service_role;

-- Returns true if the caller is still under the limit for the current window.
create or replace function rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql volatile as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / greatest(p_window_seconds, 1)) * greatest(p_window_seconds, 1));
  v_count int;
begin
  insert into rate_limits (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = rate_limits.count + 1
  returning count into v_count;
  return v_count <= greatest(p_limit, 1);
end $$;

-- Hourly cleanup so the table stays tiny.
select cron.schedule('cc_rate_limit_cleanup', '15 * * * *', $$delete from rate_limits where window_start < now() - interval '2 hours'$$);
