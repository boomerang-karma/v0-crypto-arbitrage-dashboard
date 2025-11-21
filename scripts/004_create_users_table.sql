-- Create users table for custom username/password authentication
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null,
  role text not null default 'user' check (role in ('admin', 'user')),
  is_active boolean default true,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Create index on username for faster lookups
create index if not exists idx_users_username on public.users(username);
create index if not exists idx_users_role on public.users(role);

-- Enable RLS
alter table public.users enable row level security;

-- Allow users to read their own data
create policy "users_select_own"
  on public.users for select
  using (id::text = current_setting('app.current_user_id', true));

-- Allow admins to read all users
create policy "users_select_admin"
  on public.users for select
  using (
    exists (
      select 1 from public.users u
      where u.id::text = current_setting('app.current_user_id', true)
      and u.role = 'admin'
    )
  );

-- Allow admins to insert users
create policy "users_insert_admin"
  on public.users for insert
  with check (
    exists (
      select 1 from public.users u
      where u.id::text = current_setting('app.current_user_id', true)
      and u.role = 'admin'
    )
  );

-- Allow admins to update users
create policy "users_update_admin"
  on public.users for update
  using (
    exists (
      select 1 from public.users u
      where u.id::text = current_setting('app.current_user_id', true)
      and u.role = 'admin'
    )
  );

-- Allow admins to delete users
create policy "users_delete_admin"
  on public.users for delete
  using (
    exists (
      select 1 from public.users u
      where u.id::text = current_setting('app.current_user_id', true)
      and u.role = 'admin'
    )
  );

-- Create sessions table for session management
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  token text unique not null,
  expires_at timestamp with time zone not null,
  created_at timestamp with time zone default now()
);

create index if not exists idx_sessions_token on public.sessions(token);
create index if not exists idx_sessions_user_id on public.sessions(user_id);
create index if not exists idx_sessions_expires_at on public.sessions(expires_at);

-- Enable RLS for sessions
alter table public.sessions enable row level security;

-- Sessions policies (only app can manage sessions)
create policy "sessions_select"
  on public.sessions for select
  using (true);

create policy "sessions_insert"
  on public.sessions for insert
  with check (true);

create policy "sessions_delete"
  on public.sessions for delete
  using (true);
