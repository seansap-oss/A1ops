alter table tenants add column apk_login_enabled boolean not null default true;
alter table users add column username text unique, add column auth_id uuid unique;
alter table workshop_jobs add column part_id uuid references parts_catalog, add column quantity int check(quantity>0);
alter table branch_inventory add check(qty_reserved between 0 and qty_on_hand);
alter table pos_invoices add column status text not null default 'paid' check(status in ('draft','paid','gst_filed')), add unique(workshop_job_id);
create table voice_broadcasts(
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants,
 sender uuid not null references users, target_scope text[] not null, opus_storage_key text unique not null,
 english_transcript text, auto_play boolean default false, read_receipts jsonb default '{}', created_at timestamptz default now()
);
create table operations(
 id uuid primary key default gen_random_uuid(),tenant_id uuid not null references tenants,
 kind text not null, data jsonb not null, created_at timestamptz default now()
);
create index operations_feed on operations(tenant_id,created_at desc);
create table receipts(tenant_id uuid references tenants, key text, digest text not null, response jsonb not null,primary key(tenant_id,key));
create table media_objects(id uuid primary key, tenant_id uuid not null references tenants, mime text not null, payload bytea not null);
create function immutable_media() returns trigger language plpgsql as $$
begin raise exception 'Locked media'; end; $$;
alter table job_media_logs add check(is_locked);
create trigger lock_media before update or delete on job_media_logs for each row execute function immutable_media();
create trigger lock_objects before update or delete on media_objects for each row execute function immutable_media();
alter table release_versions enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table otp_codes enable row level security;
alter table apk_devices enable row level security;
alter table voice_broadcasts enable row level security;
alter table operations enable row level security;
alter table receipts enable row level security;
alter table media_objects enable row level security;
update release_versions set latest_apk_version='1.0.2', apk_download_url=null where version_tag='v1.0.0-stable' and apk_download_url like 'https://a1ops.yourdomain.com/%';
insert into release_versions(version_tag,channel,latest_apk_version,min_apk_version) values ('v1.1.0-beta','beta','1.1.0','1.0.2'),('custom-build','custom','1.0.2','1.0.0') on conflict do nothing;
create unique index inbound_once on operations(tenant_id,(data->>'channel'),(data->>'externalId')) where kind='draft';
