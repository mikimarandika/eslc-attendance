-- ESLC Attendance: nomor siswa permanen dan berurutan.
-- Aman dijalankan pada database yang sudah memiliki siswa dan presensi.
-- UUID id, qr_token, serta relasi attendance.student_id tidak diubah.

create sequence if not exists public.students_student_number_seq;

alter table public.students
  add column if not exists student_number bigint;

with numbered_students as (
  select
    id,
    row_number() over (order by created_at asc nulls last, id asc) as assigned_number
  from public.students
  where student_number is null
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

alter table public.students
  alter column student_number set default nextval('public.students_student_number_seq');

alter table public.students
  alter column student_number set not null;

alter sequence public.students_student_number_seq
  owned by public.students.student_number;

grant usage, select on sequence public.students_student_number_seq to service_role;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'students_student_number_key'
      and conrelid = 'public.students'::regclass
  ) then
    alter table public.students
      add constraint students_student_number_key unique (student_number);
  end if;
end $$;

comment on column public.students.student_number is
  'Nomor siswa permanen, otomatis berurutan; berbeda dari UUID id dan tidak mengubah QR siswa.';
