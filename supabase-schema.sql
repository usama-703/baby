create table if not exists public.duas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  message text not null,
  created_at timestamp with time zone default now(),
  deleted_at timestamp with time zone
);

alter table public.duas enable row level security;

drop policy if exists "Allow public insert" on public.duas;
drop policy if exists "Allow public select" on public.duas;
drop policy if exists "Allow public update" on public.duas;
drop policy if exists "Allow public delete" on public.duas;

create policy "Allow public insert" on public.duas
for insert to public
with check (true);

create policy "Allow public select" on public.duas
for select to public
using (true);

create policy "Allow public update" on public.duas
for update to public
using (true)
with check (true);

create policy "Allow public delete" on public.duas
for delete to public
using (true);

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'duas'
  ) then
    alter publication supabase_realtime add table public.duas;
  end if;
end$$;
