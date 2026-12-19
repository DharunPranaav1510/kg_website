-- KG Foods CMS (Admin -> CMS). Safe to run more than once.
-- Paste the whole script into Supabase -> SQL Editor -> Run.

-- One row per set of editable content. "published" is what customers see,
-- "draft" is the work in progress (null when there is none).
create table if not exists public.cms_documents (
  key text primary key,
  published jsonb,
  draft jsonb,
  published_at timestamptz,
  published_by text,
  draft_saved_at timestamptz,
  draft_saved_by text
);

-- Every published version, so any of them can be put back.
create table if not exists public.cms_revisions (
  id bigint generated always as identity primary key,
  key text not null,
  data jsonb not null,
  saved_at timestamptz not null default now(),
  saved_by text,
  note text
);
create index if not exists cms_revisions_key_idx on public.cms_revisions (key, saved_at desc);

-- Picture library (the files live in the existing "product-images" storage bucket).
create table if not exists public.cms_media (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  name text not null default '',
  alt text not null default '',
  size_bytes int not null default 0,
  created_at timestamptz not null default now(),
  created_by text
);
create index if not exists cms_media_created_idx on public.cms_media (created_at desc);

-- Only the server (service key) may read or write these tables.
alter table public.cms_documents enable row level security;
alter table public.cms_revisions enable row level security;
alter table public.cms_media enable row level security;

-- Keep the history from growing forever: the 100 newest versions are kept.
create or replace function public.cms_trim_revisions() returns trigger
language plpgsql as $$
begin
  delete from public.cms_revisions
  where key = new.key
    and id not in (select id from public.cms_revisions where key = new.key order by saved_at desc, id desc limit 100);
  return null;
end $$;
drop trigger if exists cms_trim_revisions_trg on public.cms_revisions;
create trigger cms_trim_revisions_trg after insert on public.cms_revisions
  for each row execute function public.cms_trim_revisions();
