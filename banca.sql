alter table public.tickets
  add column odds numeric(8,2) check (odds > 1),
  add column stake numeric(10,2) check (stake > 0),
  add column manual_result text check (manual_result in ('won','lost','void'));
grant update on public.tickets to authenticated;

create table public.bankrolls (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  start_amount numeric(12,2) not null check (start_amount >= 0)
);
alter table public.bankrolls enable row level security;
grant select, insert, update on public.bankrolls to authenticated;
grant all on public.bankrolls to service_role;
create policy "banca mea" on public.bankrolls for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
