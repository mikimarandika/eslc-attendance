-- ESLC Attendance System — jalankan seluruh file ini di Supabase SQL Editor.
create extension if not exists pgcrypto;

create sequence if not exists public.students_student_number_seq;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  class_name text not null check (char_length(class_name) between 1 and 50),
  parent_name text,
  parent_phone text not null,
  qr_token text not null unique,
  created_at timestamptz not null default now()
);

-- Tambahkan nomor permanen dengan aman, termasuk bila schema ini dijalankan pada database lama.
alter table public.students add column if not exists student_number bigint;
with current_max as (
  select coalesce(max(student_number), 0) as max_number
  from public.students
), numbered_students as (
  select
    students.id,
    current_max.max_number + row_number() over (
      order by students.name asc, students.created_at asc nulls last, students.id asc
    ) as assigned_number
  from public.students
  cross join current_max
  where students.student_number is null
)
update public.students as students
set student_number = numbered_students.assigned_number
from numbered_students
where students.id = numbered_students.id;
select setval(
  'public.students_student_number_seq',
  greatest(coalesce((select max(student_number) from public.students), 0), 1),
  coalesce((select max(student_number) from public.students), 0) > 0
);
alter table public.students alter column student_number set default nextval('public.students_student_number_seq');
alter table public.students alter column student_number set not null;
alter sequence public.students_student_number_seq owned by public.students.student_number;
grant usage, select on sequence public.students_student_number_seq to service_role;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'students_student_number_key'
      and conrelid = 'public.students'::regclass
  ) then
    alter table public.students add constraint students_student_number_key unique (student_number);
  end if;
end $$;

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
  '6283848444763',
  encode(gen_random_bytes(32), 'hex')
where not exists (
  select 1 from public.students where lower(name) = 'marcel' and class_name = 'Trial Class'
);
