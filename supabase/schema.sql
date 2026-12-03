-- ============================================================================
-- TỦ THUỐC GIA ĐÌNH - SCHEMA CƠ SỞ DỮ LIỆU SUPABASE
-- Hướng dẫn: Dán toàn bộ nội dung file này vào Supabase SQL Editor và nhấn Run.
-- ============================================================================

-- 1. Extensions
create extension if not exists vector;

-- 2. Bảng profiles (Hồ sơ người dùng liên kết với Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Bảng family_members (Thành viên trong gia đình)
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  relationship text,
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other')),
  weight_kg numeric(5, 2) check (weight_kg is null or weight_kg > 0),
  allergies text[] not null default '{}',
  chronic_conditions text[] not null default '{}',
  notes text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Bảng medicines (Danh mục thuốc trong tủ thuốc gia đình)
create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  generic_name text,
  brand_name text,
  category text,
  dosage_form text,
  strength text,
  quantity numeric(10, 2) not null default 0 check (quantity >= 0),
  unit text not null default 'viên',
  min_stock_alert numeric(10, 2) not null default 5 check (min_stock_alert >= 0),
  expiry_date date,
  storage_location text,
  usage_instructions text,
  warnings text,
  barcode text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Bảng schedules (Lịch nhắc uống thuốc)
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  family_member_id uuid not null references public.family_members (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete cascade,
  dosage_amount numeric(10, 2) not null check (dosage_amount > 0),
  dosage_unit text not null default 'viên',
  frequency text not null default 'daily' check (frequency in ('daily', 'specific_days', 'as_needed')),
  times_of_day time[] not null default '{}',
  days_of_week int[] not null default '{1,2,3,4,5,6,7}',
  meal_relation text check (meal_relation in ('before_meal', 'after_meal', 'with_meal', 'anytime')),
  start_date date not null default current_date,
  end_date date,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Bảng intake_logs (Nhật ký sử dụng thuốc)
create table if not exists public.intake_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  schedule_id uuid references public.schedules (id) on delete set null,
  family_member_id uuid not null references public.family_members (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete cascade,
  scheduled_at timestamptz,
  taken_at timestamptz not null default now(),
  dosage_taken numeric(10, 2) not null check (dosage_taken > 0),
  dosage_unit text not null default 'viên',
  status text not null default 'taken' check (status in ('taken', 'skipped', 'missed')),
  notes text,
  created_at timestamptz not null default now()
);

-- 7. Bảng drug_documents (Tài liệu dược lý & vector embedding 768 chiều cho Gemini RAG)
create table if not exists public.drug_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  medicine_id uuid references public.medicines (id) on delete set null,
  title text not null,
  content text not null,
  source text,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- CHỈ MỤC (INDEXES)
-- ============================================================================
create index if not exists idx_family_members_user_id on public.family_members (user_id);
create index if not exists idx_medicines_user_id on public.medicines (user_id);
create index if not exists idx_medicines_expiry_date on public.medicines (expiry_date);
create index if not exists idx_schedules_user_id on public.schedules (user_id);
create index if not exists idx_schedules_family_member_id on public.schedules (family_member_id);
create index if not exists idx_schedules_medicine_id on public.schedules (medicine_id);
create index if not exists idx_intake_logs_user_id on public.intake_logs (user_id);
create index if not exists idx_intake_logs_family_member_id on public.intake_logs (family_member_id);
create index if not exists idx_intake_logs_taken_at on public.intake_logs (taken_at desc);
create index if not exists idx_drug_documents_user_id on public.drug_documents (user_id);
create index if not exists idx_drug_documents_medicine_id on public.drug_documents (medicine_id);
create index if not exists idx_drug_documents_embedding_hnsw
  on public.drug_documents using hnsw (embedding vector_cosine_ops);

-- ============================================================================
-- HÀM & TRIGGER TỰ ĐỘNG
-- ============================================================================

-- Tự động cập nhật cột updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_family_members_updated_at on public.family_members;
create trigger trg_family_members_updated_at
  before update on public.family_members
  for each row execute function public.set_updated_at();

drop trigger if exists trg_medicines_updated_at on public.medicines;
create trigger trg_medicines_updated_at
  before update on public.medicines
  for each row execute function public.set_updated_at();

drop trigger if exists trg_schedules_updated_at on public.schedules;
create trigger trg_schedules_updated_at
  before update on public.schedules
  for each row execute function public.set_updated_at();

drop trigger if exists trg_drug_documents_updated_at on public.drug_documents;
create trigger trg_drug_documents_updated_at
  before update on public.drug_documents
  for each row execute function public.set_updated_at();

-- Tự động tạo hồ sơ trong public.profiles khi có tài khoản mới đăng ký
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Hàm tìm kiếm ngữ nghĩa tài liệu thuốc (Vector Similarity Search)
create or replace function public.match_drug_documents (
  query_embedding vector(768),
  match_threshold float default 0.5,
  match_count int default 5,
  filter_medicine_id uuid default null
)
returns table (
  id uuid,
  medicine_id uuid,
  title text,
  content text,
  source text,
  metadata jsonb,
  similarity float
)
language sql
stable
as $$
  select
    d.id,
    d.medicine_id,
    d.title,
    d.content,
    d.source,
    d.metadata,
    1 - (d.embedding <=> query_embedding) as similarity
  from public.drug_documents d
  where d.embedding is not null
    and (d.user_id is null or d.user_id = auth.uid())
    and (filter_medicine_id is null or d.medicine_id = filter_medicine_id)
    and 1 - (d.embedding <=> query_embedding) > match_threshold
  order by d.embedding <=> query_embedding asc
  limit match_count;
$$;

-- ============================================================================
-- BẢO MẬT ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.family_members enable row level security;
alter table public.medicines enable row level security;
alter table public.schedules enable row level security;
alter table public.intake_logs enable row level security;
alter table public.drug_documents enable row level security;

-- Policies: profiles
drop policy if exists "Người dùng xem hồ sơ của chính mình" on public.profiles;
create policy "Người dùng xem hồ sơ của chính mình"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Người dùng tự tạo hồ sơ của chính mình" on public.profiles;
create policy "Người dùng tự tạo hồ sơ của chính mình"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Người dùng cập nhật hồ sơ của chính mình" on public.profiles;
create policy "Người dùng cập nhật hồ sơ của chính mình"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Policies: family_members
drop policy if exists "Quản lý thành viên gia đình của chính mình" on public.family_members;
create policy "Quản lý thành viên gia đình của chính mình"
  on public.family_members for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Policies: medicines
drop policy if exists "Quản lý thuốc của chính mình" on public.medicines;
create policy "Quản lý thuốc của chính mình"
  on public.medicines for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Policies: schedules
drop policy if exists "Quản lý lịch uống thuốc của chính mình" on public.schedules;
create policy "Quản lý lịch uống thuốc của chính mình"
  on public.schedules for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Policies: intake_logs
drop policy if exists "Quản lý nhật ký uống thuốc của chính mình" on public.intake_logs;
create policy "Quản lý nhật ký uống thuốc của chính mình"
  on public.intake_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Policies: drug_documents
drop policy if exists "Xem tài liệu thuốc dùng chung hoặc của chính mình" on public.drug_documents;
create policy "Xem tài liệu thuốc dùng chung hoặc của chính mình"
  on public.drug_documents for select
  using (user_id is null or auth.uid() = user_id);

drop policy if exists "Thêm tài liệu thuốc của chính mình" on public.drug_documents;
create policy "Thêm tài liệu thuốc của chính mình"
  on public.drug_documents for insert
  with check (auth.uid() = user_id);

drop policy if exists "Cập nhật tài liệu thuốc của chính mình" on public.drug_documents;
create policy "Cập nhật tài liệu thuốc của chính mình"
  on public.drug_documents for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Xóa tài liệu thuốc của chính mình" on public.drug_documents;
create policy "Xóa tài liệu thuốc của chính mình"
  on public.drug_documents for delete
  using (auth.uid() = user_id);

