-- ============================================================================
-- TỦ THUỐC GIA ĐÌNH - BỔ SUNG BẢNG LỊCH SỬ TƯ VẤN DƯỢC SĨ (CHAT SESSIONS)
-- Hướng dẫn: Dán nội dung file này vào Supabase SQL Editor và nhấn Run.
-- ============================================================================

-- 1. Bảng chat_sessions (Phiên trò chuyện gắn với tài khoản & thành viên gia đình)
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  family_member_id uuid references public.family_members (id) on delete set null,
  member_name_snapshot text,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Bảng chat_messages (Từng tin nhắn trong mỗi phiên tư vấn)
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  member_name text,
  safety_alert jsonb,
  citations jsonb not null default '[]'::jsonb,
  disclaimer text,
  created_at timestamptz not null default now()
);

-- 3. Chỉ mục tối ưu truy vấn theo tài khoản, thành viên và phiên chat
create index if not exists idx_chat_sessions_user_updated
  on public.chat_sessions (user_id, updated_at desc);

create index if not exists idx_chat_sessions_family_member_id
  on public.chat_sessions (family_member_id);

create index if not exists idx_chat_messages_session_created
  on public.chat_messages (session_id, created_at asc);

create index if not exists idx_chat_messages_user_id
  on public.chat_messages (user_id);

-- 4. Trigger tự động cập nhật updated_at trên chat_sessions
do $$
begin
  if not exists (
    select 1 from pg_trigger where tgname = 'trg_chat_sessions_updated_at'
  ) then
    create trigger trg_chat_sessions_updated_at
      before update on public.chat_sessions
      for each row execute function public.set_updated_at();
  end if;
end
$$;

-- 5. Cấp quyền & bật Row Level Security (RLS)
grant select, insert, update, delete on
  public.chat_sessions,
  public.chat_messages
to authenticated;

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_sessions'
      and policyname = 'Người dùng quản lý phiên chat của chính mình'
  ) then
    create policy "Người dùng quản lý phiên chat của chính mình"
      on public.chat_sessions for all
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'chat_messages'
      and policyname = 'Người dùng quản lý tin nhắn chat của chính mình'
  ) then
    create policy "Người dùng quản lý tin nhắn chat của chính mình"
      on public.chat_messages for all
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end
$$;
