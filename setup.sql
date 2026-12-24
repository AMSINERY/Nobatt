create table staff(user_id uuid primary key references auth.users on delete cascade, name text not null);

create table customers(
  id bigint generated always as identity primary key,
  name text not null, phone text not null unique check (phone ~ '^09[0-9]{9}$'),
  birth text, job text, source text, rating text, note text,
  referrer_id bigint references customers on delete set null,
  version int not null default 1);

create table appts(
  id bigint generated always as identity primary key,
  customer_id bigint not null references customers,
  date text not null, start text not null, "end" text not null check ("end" > start),
  service text, design boolean default false, effect boolean default false,
  status text not null check (status in ('رزرو','انجام شد','لغو','نیامد')),
  amount bigint default 0 check (amount >= 0), deposit bigint default 0 check (deposit >= 0),
  method text, note text, by_name text, version int not null default 1);

alter table staff enable row level security;
alter table customers enable row level security;
alter table appts enable row level security;

create function is_staff() returns boolean language sql security definer set search_path = public
as $$ select exists(select 1 from staff where user_id = auth.uid()) $$;

create policy own on staff for select to authenticated using (user_id = auth.uid());
create policy team on customers for all to authenticated using (is_staff()) with check (is_staff());
create policy team on appts for all to authenticated using (is_staff()) with check (is_staff());
grant select on staff to authenticated;
grant select, insert, update, delete on customers, appts to authenticated;

create function bump() returns trigger language plpgsql as $$ begin new.version = old.version + 1; return new; end $$;
create trigger v before update on customers for each row execute function bump();
create trigger v before update on appts for each row execute function bump();

create function stamp() returns trigger language plpgsql security definer set search_path = public
as $$ begin new.by_name = (select name from staff where user_id = auth.uid()); return new; end $$;
create trigger s before insert or update on appts for each row execute function stamp();
