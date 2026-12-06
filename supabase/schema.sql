-- ESLC Attendance System — jalankan seluruh file ini di Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  class_name text not null check (char_length(class_name) between 1 and 50),
  parent_name text,
  parent_phone text not null,
  qr_token text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  attendance_date date not null,
  checked_in_at timestamptz not null default now(),
  whatsapp_message text not null,
  whatsapp_status text not null default 'pending'
    check (whatsapp_status in ('pending', 'sent', 'failed', 'not_configured')),
  whatsapp_message_id text,
  whatsapp_error text,
  created_at timestamptz not null default now(),
  constraint attendance_one_checkin_per_student_per_day unique (student_id, attendance_date)
);

create index if not exists attendance_date_idx on public.attendance (attendance_date desc);
create index if not exists attendance_student_idx on public.attendance (student_id);

-- API menggunakan service_role hanya di server. Tidak ada akses langsung dari browser/anon.
alter table public.students enable row level security;
alter table public.attendance enable row level security;
revoke all on public.students from anon, authenticated;
revoke all on public.attendance from anon, authenticated;
grant all on public.students to service_role;
grant all on public.attendance to service_role;

-- Data percobaan Marcel. QR token acak akan ditampilkan di menu Data Siswa.
insert into public.students (name, class_name, parent_name, parent_phone, qr_token)
select
  'Marcel',
  'Trial Class',
  'Orang Tua Marcel',
  '6281280788600',
  encode(gen_random_bytes(32), 'hex')
where not exists (
  select 1 from public.students where lower(name) = 'marcel' and class_name = 'Trial Class'
);
