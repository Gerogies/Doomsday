create extension if not exists pgcrypto with schema extensions;
create table public.doom_players (code text primary key, name text, ticket integer unique check(ticket between 1 and 16));
create table public.doom_event (id integer primary key check(id=1), winners integer[] not null, revealed boolean not null default false);
alter table public.doom_players enable row level security;
alter table public.doom_event enable row level security;
revoke all on public.doom_players, public.doom_event from anon, authenticated;
insert into public.doom_players(code) select encode(extensions.gen_random_bytes(16),'hex') from generate_series(1,16);
insert into public.doom_event(id,winners) select 1,array(select n from generate_series(1,16) n order by random() limit 3);
create function public.doom_claim(p_code text,p_name text,p_ticket integer) returns void language plpgsql set search_path=public as $$
begin
perform 1 from doom_event where id=1 and not revealed for update;
if not found then raise exception 'Event closed'; end if;
update doom_players set name=p_name,ticket=p_ticket where code=p_code and ticket is null;
if not found then raise exception 'Invalid code or already claimed'; end if;
end; $$;
create function public.doom_reveal() returns void language plpgsql set search_path=public as $$
begin
perform 1 from doom_event where id=1 for update;
if (select count(*) from doom_players where ticket is not null) <> 16 then raise exception 'Not everyone is ready'; end if;
update doom_event set revealed=true where id=1;
end; $$;
revoke execute on function public.doom_claim(text,text,integer), public.doom_reveal() from public, anon, authenticated;
grant execute on function public.doom_claim(text,text,integer), public.doom_reveal() to service_role;
