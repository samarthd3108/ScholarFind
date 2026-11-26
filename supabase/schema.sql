-- ScholarFind Supabase Schema
-- Run this SQL in your Supabase Dashboard -> SQL Editor for project znxhzoimrmqzhbgfitgr

-- 1. Student Form Submissions (stores every Eligibility Finder submission)
create table if not exists public.student_submissions (
  id uuid primary key default gen_random_uuid(),
  student_id text,
  full_name text not null,
  date_of_birth text,
  gender text,
  email text not null,
  phone_number text,
  education_level text not null,
  course text,
  specialization text,
  percentage numeric,
  passing_year integer,
  college text,
  current_year_of_study text,
  family_income numeric,
  income_certificate_available boolean default false,
  state text,
  district text,
  domicile_state text,
  social_category text,
  minority_status boolean default false,
  disability_status boolean default false,
  first_generation_student boolean default false,
  orphan_status boolean default false,
  single_parent_household boolean default false,
  eligible_count integer default 0,
  matched_scholarship_ids jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_submissions_email on public.student_submissions (email);
create index if not exists idx_student_submissions_created_at on public.student_submissions (created_at desc);

-- 2. Registered Students (stores registered student accounts & latest profile)
create table if not exists public.students (
  id text primary key,
  name text not null,
  email text unique not null,
  phone text,
  role text not null default 'student',
  profile jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Student Activity Logs (for admin activity spectating persistence)
create table if not exists public.student_activity_logs (
  id text primary key,
  student_id text,
  student_name text not null,
  student_email text,
  action text not null,
  title text not null,
  details text not null,
  scholarship_id text,
  scholarship_name text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.student_submissions enable row level security;
alter table public.students enable row level security;
alter table public.student_activity_logs enable row level security;

-- Allow student form submissions via the publishable key (insert-only for public intake)
drop policy if exists "Allow student form submission inserts" on public.student_submissions;
create policy "Allow student form submission inserts"
  on public.student_submissions
  for insert
  to anon, authenticated
  with check (true);

-- Note: SELECT/UPDATE/DELETE on student_submissions, students, and student_activity_logs
-- remain restricted to service_role by default to protect student PII.
-- To view Supabase rows inside the Admin Console, add SUPABASE_SERVICE_ROLE_KEY in Settings -> Secrets.
