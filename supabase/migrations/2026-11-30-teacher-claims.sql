-- Teacher claims: a teacher proposes what they teach, the administrator approves.
-- A claim is an ordinary src_assignments row; only its status is new. Existing rows
-- default to 'active', so every assignment made before this migration keeps working.
alter table public.src_assignments
  add column if not exists status text not null default 'active';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'src_assignment_status_check'
  ) then
    alter table public.src_assignments
      add constraint src_assignment_status_check
      check (status in ('pending', 'active', 'declined'));
  end if;
end $$;

create index if not exists src_assignment_pending_idx
  on public.src_assignments (school_id, status)
  where status = 'pending';

-- Teachers keep read access to their own rows; pending claims are visible to them and
-- to their administrator. Nothing else about the existing policies changes.
