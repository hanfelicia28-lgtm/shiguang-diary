-- Standalone installation in Supabase SQL Editor. Existing diary tables are untouched.
begin;
create table public.mobile_owners (id uuid primary key references auth.users(id));
alter table public.mobile_owners enable row level security;
grant select on public.mobile_owners to anon,authenticated;
create policy own_membership on public.mobile_owners for select to authenticated using(id=auth.uid());
create table public.mobile_drafts (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users(id),
 kind text not null default 'daily' check(kind in ('daily','book','film','thought')),
 title text not null default '', body text not null default '', subject text not null default '',
 date date not null default current_date, images text[] not null default '{}',
 revision integer not null default 1, updated_at timestamptz not null default now()
);
create table public.mobile_posts (
 id uuid primary key references public.mobile_drafts(id), owner_id uuid not null references auth.users(id),
 kind text not null, title text not null, body text not null, subject text not null,
 date date not null, images text[] not null, published_at timestamptz not null default now()
);
alter table public.mobile_drafts enable row level security;
alter table public.mobile_posts enable row level security;
grant select,insert,update on public.mobile_drafts to authenticated;
grant select on public.mobile_posts to anon,authenticated;
create policy owner_drafts on public.mobile_drafts for all to authenticated
 using(owner_id=auth.uid() and exists(select 1 from public.mobile_owners where id=auth.uid()))
 with check(owner_id=auth.uid() and exists(select 1 from public.mobile_owners where id=auth.uid()));
create policy published_posts on public.mobile_posts for select using(true);
create function public.mobile_revision() returns trigger language plpgsql as $$
begin new.revision=old.revision+1; new.updated_at=now(); new.owner_id=old.owner_id; return new; end $$;
create trigger mobile_revision before update on public.mobile_drafts for each row execute function public.mobile_revision();
create function public.mobile_publish(record_id uuid, expected_revision integer, withdraw boolean default false)
returns void language plpgsql security definer set search_path=public as $$
declare d public.mobile_drafts;
begin
 if not exists(select 1 from mobile_owners where id=auth.uid()) then raise exception 'Not authorized'; end if;
 select * into d from mobile_drafts where id=record_id and owner_id=auth.uid() for update;
 if not found or d.revision<>expected_revision then raise exception 'Record changed; reload before publishing'; end if;
 if withdraw then delete from mobile_posts where id=d.id; return; end if;
 if btrim(d.body)='' and cardinality(d.images)=0 then raise exception 'Add text or photos first'; end if;
 insert into mobile_posts(id,owner_id,kind,title,body,subject,date,images)
 values(d.id,d.owner_id,d.kind,d.title,d.body,d.subject,d.date,d.images)
 on conflict(id) do update set kind=excluded.kind,title=excluded.title,body=excluded.body,subject=excluded.subject,date=excluded.date,images=excluded.images,published_at=now();
end $$;
revoke all on function public.mobile_publish(uuid,integer,boolean) from public;
grant execute on function public.mobile_publish(uuid,integer,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('mobile-photos','mobile-photos',false,10485760,array['image/jpeg','image/png','image/webp']);
create policy mobile_photo_upload on storage.objects for insert to authenticated
 with check(bucket_id='mobile-photos' and (storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.mobile_owners where id=auth.uid()));
create policy mobile_photo_read on storage.objects for select to anon,authenticated
 using(bucket_id='mobile-photos' and (
 ((storage.foldername(name))[1]=auth.uid()::text and exists(select 1 from public.mobile_owners where id=auth.uid()))
 or exists(select 1 from public.mobile_posts p where storage.objects.name=any(p.images))));
commit;
-- After creating your Auth user, run separately with your real user UUID:
-- insert into public.mobile_owners(id) values ('YOUR-AUTH-USER-UUID');
