-- ============================================================================
-- TỦ THUỐC GIA ĐÌNH - BỔ SUNG PHÂN QUYỀN & RLS CHUẨN CHO SUPABASE
-- Hướng dẫn: Dán toàn bộ nội dung file này vào Supabase SQL Editor và nhấn Run
--            (chỉ cần chạy 1 lần nếu bảng đã bật RLS hoặc cần cấp quyền API).
-- ============================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.family_members,
  public.medicines,
  public.schedules,
  public.intake_logs,
  public.drug_documents
to authenticated;

alter table public.profiles enable row level security;
alter table public.family_members enable row level security;
alter table public.medicines enable row level security;
alter table public.schedules enable row level security;
alter table public.intake_logs enable row level security;
alter table public.drug_documents enable row level security;

-- 1. profiles
drop policy if exists "Authenticated user selects own profile" on public.profiles;
create policy "Authenticated user selects own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Authenticated user inserts own profile" on public.profiles;
create policy "Authenticated user inserts own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Authenticated user updates own profile" on public.profiles;
create policy "Authenticated user updates own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. family_members
drop policy if exists "Authenticated user manages own family_members" on public.family_members;
create policy "Authenticated user manages own family_members"
  on public.family_members for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. medicines
drop policy if exists "Authenticated user manages own medicines" on public.medicines;
create policy "Authenticated user manages own medicines"
  on public.medicines for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. schedules
drop policy if exists "Authenticated user manages own schedules" on public.schedules;
create policy "Authenticated user manages own schedules"
  on public.schedules for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. intake_logs
drop policy if exists "Authenticated user manages own intake_logs" on public.intake_logs;
create policy "Authenticated user manages own intake_logs"
  on public.intake_logs for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. drug_documents
drop policy if exists "Authenticated user reads shared or own drug_documents" on public.drug_documents;
create policy "Authenticated user reads shared or own drug_documents"
  on public.drug_documents for select
  to authenticated
  using (user_id is null or auth.uid() = user_id);

drop policy if exists "Authenticated user inserts own drug_documents" on public.drug_documents;
create policy "Authenticated user inserts own drug_documents"
  on public.drug_documents for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Authenticated user updates own drug_documents" on public.drug_documents;
create policy "Authenticated user updates own drug_documents"
  on public.drug_documents for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Authenticated user deletes own drug_documents" on public.drug_documents;
create policy "Authenticated user deletes own drug_documents"
  on public.drug_documents for delete
  to authenticated
  using (auth.uid() = user_id);
