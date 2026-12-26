-- Apply only to a new table in the owner's Supabase project.
begin;
create table public.jarvis_memories (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  revision uuid not null,
  text text check (text is null or length(text) between 1 and 400),
  primary key (owner, id)
);
-- Direct SQL edits also need a new revision so a queued client can detect them.
create function public.jarvis_memory_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.revision = old.revision and new.text is distinct from old.text then
    new.revision := gen_random_uuid();
  end if;
  return new;
end;
$$;
create trigger jarvis_revision before update on public.jarvis_memories
for each row execute function public.jarvis_memory_revision();
alter table public.jarvis_memories enable row level security;
revoke all on public.jarvis_memories from public, anon, authenticated;
grant select, insert, update on public.jarvis_memories to authenticated;
create policy jarvis_owner on public.jarvis_memories for all to authenticated
using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
commit;
