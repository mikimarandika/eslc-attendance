-- ESLC Attendance 1.1.1: update the trial student's parent WhatsApp number.
-- Run once in Supabase SQL Editor for an existing project.
-- Stored in normalized Indonesian international format (without +).
update public.students
set parent_phone = '6283848444763'
where lower(name) = 'marcel'
  and class_name = 'Trial Class';
