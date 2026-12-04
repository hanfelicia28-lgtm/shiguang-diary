import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL migration enforces account isolation, publication boundaries, and revisions', async () => {
  const db = new PGlite();
  const alice = '11111111-1111-4111-8111-111111111111';
  const bob = '22222222-2222-4222-8222-222222222222';
  try {
    // Emulate only Supabase's Auth contract; this never connects to a real project.
    await db.exec(`create role anon nologin; create role authenticated nologin;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      insert into auth.users values ('${alice}'), ('${bob}');`);
    await db.exec(await readFile(new URL('../migrations/202612040001_initial.sql', import.meta.url), 'utf8'));
    const asUser = async id => db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub', '${id}', false);`);
    await asUser(alice);
    await db.exec(`insert into public.planet_profiles(display_name) values ('Alice');
      insert into public.planet_diary_entries(id,title,content,tags) values ('old-diary','今天','私密日记','["生活"]');
      insert into public.planet_collection_items(id,kind,name,state) values ('old-book','book','我的书','reading');
      insert into public.planet_reviews(id,collection_item_id,body,rating) values ('review-a','old-book','私密书评',4.5);
      insert into public.planet_showcase_entries(collection_item_id,kind,title,caption) values ('old-book','book','展览标题','仅用于公开的文字');`);
    assert.equal((await db.query('select count(*)::int as n from public.planet_diary_entries')).rows[0].n, 1);
    await assert.rejects(db.exec(`insert into public.planet_diary_entries(user_id,id) values ('${bob}','spoofed')`), error => error.code === '42501');
    await assert.rejects(db.exec(`update public.planet_diary_entries set user_id='${bob}' where id='old-diary'`), error => error.code === '42501');
    await assert.rejects(db.query('insert into public.planet_diary_entries(id,tags) values ($1,$2)', ['bad-tag', JSON.stringify(['x'.repeat(101)])]), error => error.code === '23514');
    await assert.rejects(db.exec(`insert into public.planet_collection_items(id,kind,name,state) values ('bad-film','film','电影','reading')`), error => error.code === '23514');
    await asUser(bob);
    for (const table of ['planet_profiles', 'planet_diary_entries', 'planet_collection_items', 'planet_reviews', 'planet_showcase_entries']) {
      assert.equal((await db.query(`select count(*)::int as n from public.${table}`)).rows[0].n, 0, table + ' must be private');
    }
    assert.equal((await db.query(`update public.planet_reviews set body='attack' where id='review-a' returning id`)).rows.length, 0);
    await assert.rejects(db.exec(`insert into public.planet_reviews(collection_item_id,body) values ('old-book','cross-owner')`), error => error.code === '23503');
    await db.exec(`insert into public.planet_diary_entries(id,title) values ('old-diary','Bob own ID');`);
    await asUser(alice);
    const original = (await db.query(`select created_at from public.planet_diary_entries where id='old-diary'`)).rows[0].created_at;
    const updated = (await db.query(`update public.planet_diary_entries set content='第二版',created_at='2000-01-01',revision=999 where id='old-diary' and revision=1 returning revision,created_at`)).rows[0];
    assert.equal(updated.revision, 2);
    assert.equal(String(updated.created_at), String(original));
    assert.equal((await db.query(`update public.planet_diary_entries set content='stale' where id='old-diary' and revision=1 returning id`)).rows.length, 0);
    await db.exec(`reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);`);
    await assert.rejects(db.exec('select * from public.planet_diary_entries'), error => error.code === '42501');
    assert.equal((await db.query('select count(*)::int as n from public.planet_showcase_entries')).rows[0].n, 0);
    await asUser(alice);
    await db.exec(`update public.planet_showcase_entries set published_at=now() where collection_item_id='old-book';
      update public.planet_reviews set body='后来新增的私密感受' where id='review-a';`);
    await db.exec(`reset role; set role anon; select set_config('request.jwt.claim.sub', '', false);`);
    assert.equal((await db.query('select caption from public.planet_showcase_entries')).rows[0].caption, '仅用于公开的文字');
    await assert.rejects(db.exec('select body from public.planet_reviews'), error => error.code === '42501');
    await asUser(bob);
    assert.equal((await db.query(`update public.planet_showcase_entries set caption='attack' returning id`)).rows.length, 0);
    await asUser(alice);
    await db.exec(`update public.planet_showcase_entries set published_at=null where collection_item_id='old-book'`);
    await db.exec('reset role; set role anon;');
    assert.equal((await db.query('select count(*)::int as n from public.planet_showcase_entries')).rows[0].n, 0);
  } finally { await db.close(); }
});
