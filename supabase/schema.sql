-- Run once in the Supabase SQL Editor.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null check (char_length(name) between 1 and 80),
  student_id text check (char_length(student_id) <= 40),
  course text check (course in ('B.Tech', 'M.Tech', 'MCA')),
  department text check (char_length(department) <= 80),
  year text check (char_length(year) <= 20),
  semester text check (char_length(semester) <= 20),
  photo text check (char_length(photo) <= 200000),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, student_id, course, department, year, semester, photo)
  on public.profiles to authenticated;

-- Only college addresses, enforced by the database itself.
create function public.enforce_college_email() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.email is null or lower(new.email) !~ '^[^@[:space:]]+@mgits\.ac\.in$' then
    raise exception 'Only @mgits.ac.in email addresses are allowed';
  end if;
  return new;
end $$;

create trigger enforce_college_email
  before insert or update of email on auth.users
  for each row execute function public.enforce_college_email();

create function public.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name, student_id, course, department, year, semester)
  values (
    new.id, new.email,
    coalesce(nullif(left(trim(new.raw_user_meta_data->>'name'), 80), ''), 'Student'),
    new.raw_user_meta_data->>'student_id',
    nullif(new.raw_user_meta_data->>'course', ''),
    new.raw_user_meta_data->>'department',
    new.raw_user_meta_data->>'year',
    new.raw_user_meta_data->>'semester'
  );
  return new;
end $$;

create trigger create_profile
  after insert on auth.users
  for each row execute function public.create_profile();
