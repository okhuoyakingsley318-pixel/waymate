-- Waymate Phase 1 core schema: waybill collection and delivery.
-- Money: numeric(12,2) + currency. Timestamps: timestamptz (UTC).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- enums
create type app_role as enum ('student','admin','agent','vendor','restaurant','super_admin');

create type waybill_status as enum (
  'REQUESTED','AWAITING_PAYMENT','PAID','ASSIGNED','COLLECTING','COLLECTED',
  'STORED_READY_FOR_PICKUP','OUT_FOR_DELIVERY','DELIVERED','PICKED_UP',
  'CANCELLED','ISSUE_REPORTED'
);

create type fulfillment_type as enum ('hostel_delivery','collection_point');
create type payment_status as enum ('pending','success','failed','abandoned','refunded');
create type handover_event_type as enum ('collected','stored','ready_for_pickup','delivered','picked_up','issue');

-- ---------------------------------------------------------------- profiles / roles
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text,
  matric_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- Helper functions used by RLS. SECURITY DEFINER so policies can read user_roles.
create or replace function has_role(r app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role = r);
$$;

create or replace function is_staff_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and role in ('admin','super_admin'));
$$;

-- Every new auth user gets a profile and the student role.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name','Student'), new.raw_user_meta_data->>'phone');
  insert into user_roles (user_id, role) values (new.id, 'student');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function handle_new_user();

-- ---------------------------------------------------------------- waybill requests
create or replace function generate_public_reference() returns text
language sql volatile as $$
  select 'WM-' || extract(year from now())::int || '-' ||
         upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
$$;

create table waybill_requests (
  id uuid primary key default gen_random_uuid(),
  public_reference text not null unique default generate_public_reference(),
  student_id uuid not null references profiles(id),
  contact_phone text not null,
  courier_name text not null check (char_length(courier_name) between 2 and 120),
  collection_location text not null check (char_length(collection_location) between 2 and 200),
  tracking_number text,
  sender_name text,
  package_description text not null check (char_length(package_description) between 3 and 300),
  fulfillment_type fulfillment_type not null,
  delivery_address text,
  special_instructions text check (special_instructions is null or char_length(special_instructions) <= 500),
  status waybill_status not null default 'REQUESTED',
  quoted_fee numeric(12,2) check (quoted_fee is null or quoted_fee >= 0),
  currency char(3) not null default 'NGN',
  assigned_agent_id uuid references profiles(id),
  pickup_code_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hostel_needs_address check (
    fulfillment_type <> 'hostel_delivery' or (delivery_address is not null and char_length(delivery_address) >= 3)
  )
);

create index on waybill_requests (student_id);
create index on waybill_requests (status);
create index on waybill_requests (created_at desc);
create index on waybill_requests (assigned_agent_id);

create table waybill_status_events (
  id uuid primary key default gen_random_uuid(),
  waybill_request_id uuid not null references waybill_requests(id) on delete cascade,
  previous_status waybill_status,
  new_status waybill_status not null,
  changed_by uuid references auth.users(id),
  note text,
  created_at timestamptz not null default now()
);
create index on waybill_status_events (waybill_request_id, created_at);

-- Append-only history.
create or replace function forbid_mutation() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name; end $$;

create trigger status_events_no_update before update or delete on waybill_status_events
for each row execute function forbid_mutation();

-- Status history written by the database so it cannot be skipped.
create or replace function log_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into waybill_status_events (waybill_request_id, previous_status, new_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into waybill_status_events (waybill_request_id, previous_status, new_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger waybill_status_log_ins after insert on waybill_requests
for each row execute function log_status_change();

create or replace function touch_and_log_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.status is distinct from old.status then
    insert into waybill_status_events (waybill_request_id, previous_status, new_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;

create trigger waybill_status_log_upd before update on waybill_requests
for each row execute function touch_and_log_update();

-- ---------------------------------------------------------------- payments
create table payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  waybill_request_id uuid references waybill_requests(id),
  amount numeric(12,2) not null check (amount >= 0),
  currency char(3) not null default 'NGN',
  provider text not null,
  provider_reference text not null unique,
  status payment_status not null default 'pending',
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index on payments (waybill_request_id);
create index on payments (user_id);

-- Processed webhook events: gives idempotency for duplicate deliveries.
create table payment_webhook_events (
  provider text not null,
  event_id text not null,
  received_at timestamptz not null default now(),
  primary key (provider, event_id)
);

-- ---------------------------------------------------------------- assignments, handovers, support, audit
create table agent_assignments (
  id uuid primary key default gen_random_uuid(),
  waybill_request_id uuid not null references waybill_requests(id) on delete cascade,
  agent_id uuid not null references profiles(id),
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now(),
  accepted_at timestamptz,
  completed_at timestamptz
);
create index on agent_assignments (agent_id);
create index on agent_assignments (waybill_request_id);

create table package_handover_events (
  id uuid primary key default gen_random_uuid(),
  waybill_request_id uuid not null references waybill_requests(id) on delete cascade,
  event_type handover_event_type not null,
  actor_id uuid not null references auth.users(id),
  notes text,
  evidence_path text,
  occurred_at timestamptz not null default now()
);
create index on package_handover_events (waybill_request_id);
create trigger handover_no_update before update or delete on package_handover_events
for each row execute function forbid_mutation();

create table support_issues (
  id uuid primary key default gen_random_uuid(),
  waybill_request_id uuid references waybill_requests(id) on delete set null,
  reported_by uuid not null references auth.users(id),
  category text not null,
  description text not null check (char_length(description) between 3 and 1000),
  status text not null default 'open' check (status in ('open','in_progress','resolved')),
  resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb, -- never secrets or payment credentials
  created_at timestamptz not null default now()
);
create trigger audit_no_update before update or delete on audit_logs
for each row execute function forbid_mutation();

-- Service settings / feature flags (Phase 2 and 3 stay off until enabled).
create table service_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into service_settings (key, value) values
  ('feature_waybill',     'true'::jsonb),
  ('feature_food',        'false'::jsonb),
  ('feature_marketplace', 'false'::jsonb),
  ('campus',              '{"name":"IBBU Lapai","state":"Niger"}'::jsonb),
  -- OWNER DECISIONS: leave empty until confirmed. Do not invent values.
  ('collection_point',    '{"address":null,"hours":null}'::jsonb);

-- ---------------------------------------------------------------- Row Level Security
alter table profiles                enable row level security;
alter table user_roles              enable row level security;
alter table waybill_requests        enable row level security;
alter table waybill_status_events   enable row level security;
alter table payments                enable row level security;
alter table payment_webhook_events  enable row level security;
alter table agent_assignments       enable row level security;
alter table package_handover_events enable row level security;
alter table support_issues          enable row level security;
alter table audit_logs              enable row level security;
alter table service_settings        enable row level security;

-- profiles
create policy profiles_self_read   on profiles for select using (id = auth.uid() or is_staff_admin());
create policy profiles_self_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- user_roles: users see own roles; only super admins change roles.
create policy roles_read_own   on user_roles for select using (user_id = auth.uid() or is_staff_admin());
create policy roles_super_all  on user_roles for all using (has_role('super_admin')) with check (has_role('super_admin'));

-- waybill_requests
create policy wr_student_read on waybill_requests for select using (student_id = auth.uid());
create policy wr_admin_read   on waybill_requests for select using (is_staff_admin());
create policy wr_agent_read   on waybill_requests for select using (assigned_agent_id = auth.uid() and has_role('agent'));
-- Students may only create their own request, in the initial state, with no fee or agent.
create policy wr_student_insert on waybill_requests for insert with check (
  student_id = auth.uid()
  and status = 'REQUESTED'
  and quoted_fee is null
  and assigned_agent_id is null
  and pickup_code_hash is null
);
create policy wr_admin_update on waybill_requests for update using (is_staff_admin()) with check (is_staff_admin());
-- Agents never UPDATE requests directly; status moves go through server code (service role) after permission checks.

-- status history
create policy wse_student_read on waybill_status_events for select using (
  exists (select 1 from waybill_requests w where w.id = waybill_request_id and w.student_id = auth.uid()));
create policy wse_admin_read on waybill_status_events for select using (is_staff_admin());
create policy wse_agent_read on waybill_status_events for select using (
  exists (select 1 from waybill_requests w where w.id = waybill_request_id and w.assigned_agent_id = auth.uid()));

-- payments: read-only for students; writes only by service role (webhook / server actions)
create policy pay_student_read on payments for select using (user_id = auth.uid());
create policy pay_admin_read   on payments for select using (is_staff_admin());

-- assignments
create policy asg_agent_read  on agent_assignments for select using (agent_id = auth.uid());
create policy asg_admin_all   on agent_assignments for all using (is_staff_admin()) with check (is_staff_admin());

-- handover events
create policy peh_agent_read on package_handover_events for select using (
  exists (select 1 from waybill_requests w where w.id = waybill_request_id and w.assigned_agent_id = auth.uid()));
create policy peh_agent_insert on package_handover_events for insert with check (
  actor_id = auth.uid() and has_role('agent') and
  exists (select 1 from waybill_requests w where w.id = waybill_request_id and w.assigned_agent_id = auth.uid()));
create policy peh_admin_read on package_handover_events for select using (is_staff_admin());
create policy peh_student_read on package_handover_events for select using (
  exists (select 1 from waybill_requests w where w.id = waybill_request_id and w.student_id = auth.uid()));

-- support issues
create policy si_own_read   on support_issues for select using (reported_by = auth.uid() or is_staff_admin());
create policy si_own_insert on support_issues for insert with check (reported_by = auth.uid());
create policy si_admin_upd  on support_issues for update using (is_staff_admin()) with check (is_staff_admin());

-- audit logs: admin read only; inserts happen server-side with the service role.
create policy audit_admin_read on audit_logs for select using (is_staff_admin());

-- settings: readable by everyone (feature flags, public campus info); writable by super admin.
create policy settings_read  on service_settings for select using (true);
create policy settings_write on service_settings for all using (has_role('super_admin')) with check (has_role('super_admin'));

-- payment_webhook_events: no policies = no client access; service role only.

-- ---------------------------------------------------------------- private storage for proof files
insert into storage.buckets (id, name, public) values ('package-evidence','package-evidence', false)
on conflict (id) do nothing;
-- Access to this bucket is through signed URLs created server-side; no client policies are added.
