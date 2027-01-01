import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {summary} from '../lib/attendance.ts';

test('four marks, untouched classes, and exact target predictions',()=>{
  const rows=['Present','Absent','Proxy','Cancelled',null].map(status=>({status,kind:'Lecture'}));
  const result=summary(rows,75);
  assert.equal(result.percent,200/3);
  assert.deepEqual(result.counts,{Present:1,Absent:1,Proxy:1,Cancelled:1});
  assert.equal(result.remaining,1);
  assert.equal(summary([...rows,{status:'Present',kind:'Lecture'}],75).remaining,0);
  assert.equal(summary(rows,100).remaining,null);
  assert.equal(summary([],75).percent,null);
  assert.equal(summary([],75).remaining,1);
});

test('weighted attendance: lecture 1, lab 2, tutorial 0.5',()=>{
  const rows=[
    {status:'Present',kind:'Lecture'},   // +1 attended
    {status:'Absent',kind:'Practical'},  // +2 absent
    {status:'Proxy',kind:'Tutorial'},    // +0.5 attended
    {status:'Cancelled',kind:'Practical'}, // excluded from total
    {status:null,kind:'Lecture'},        // untouched
  ];
  const result=summary(rows,75);
  assert.deepEqual(result.counts,{Present:1,Absent:2,Proxy:0.5,Cancelled:2});
  assert.equal(result.attended,1.5);
  assert.equal(result.total,3.5);
  assert.equal(Number(result.percent.toFixed(1)),42.9);
  assert.equal(result.remaining,4.5); // (75*3.5 - 100*1.5)/25 = 4.5
  const safe=summary([
    {status:'Present',kind:'Practical'}, // +2
    {status:'Present',kind:'Lecture'},   // +1
    {status:'Absent',kind:'Lecture'},    // +1 -> 3/4 = 75%
  ],75);
  assert.equal(safe.percent,75);
  assert.equal(safe.remaining,0);
  assert.equal(safe.safeToSkip,0);
  const ahead=summary([
    {status:'Present',kind:'Practical'}, // +2
    {status:'Present',kind:'Practical'}, // +2
    {status:'Absent',kind:'Lecture'},    // +1 -> 4/5 = 80%
  ],75);
  assert.equal(ahead.safeToSkip,0); // (400/75)-5 = 0.333 -> floor to 0.5 = 0
  const tutSafe=summary([
    {status:'Present',kind:'Practical'}, // +2
    {status:'Present',kind:'Practical'}, // +2 -> 4/4 = 100%
  ],75);
  assert.equal(tutSafe.safeToSkip,1); // (400/75)-4 = 1.333 -> floor to 0.5 = 1
});

test('PostgreSQL enforces identity, ownership, holiday and four-status rules',async()=>{
  const db=new PGlite();
  const a='00000000-0000-4000-8000-000000000001';
  const b='00000000-0000-4000-8000-000000000002';
  const c='00000000-0000-4000-8000-000000000003';
  try {
    await db.exec(`create schema auth; create role anon; create role authenticated; create role supabase_auth_admin;
      create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
      create table auth.identities(user_id uuid,provider text,identity_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
      grant usage on schema auth to authenticated;
      insert into auth.users values ('${a}','a@gmail.com',now()),('${b}','b@gmail.com',now()),('${c}','c@example.org',now());
      insert into auth.identities select id,'google',jsonb_build_object('email',email,'email_verified',true) from auth.users;`);
    await db.exec(await readFile('supabase/migrations/001_attendance.sql','utf8'));
    await db.exec(await readFile('supabase/migrations/002_allow_personal_google.sql','utf8'));
    const hook = async provider => (await db.query(
      'select public.daybook_before_signup($1::jsonb) as result',
      [JSON.stringify({user:{email:'a@gmail.com',app_metadata:{provider}}})]
    )).rows[0].result;
    assert.deepEqual(await hook('google'),{});
    assert.equal((await hook('email')).error.http_code,403);
    await db.exec("update auth.identities set provider='email' where user_id='"+c+"'");
    await db.exec(await readFile('supabase/calendar.sql','utf8'));
    // A past holiday fixture keeps this test independent of the system clock.
    await db.exec("insert into public.daybook_calendar values('2020-01-06','Test closure')");
    async function login(id){await db.exec(`set role authenticated; set request.jwt.claim.sub='${id}'`);}
    await login(a);
    await db.exec("insert into daybook_records(id,batch,day,start_time,code,kind,extra,status) values ('extra-a','1B17','2020-01-06','09:00','UCB009','Lecture',true,'Proxy')");
    await db.exec("insert into daybook_targets(target) values(85)");
    await assert.rejects(db.exec("insert into daybook_records(id,batch,day,start_time,code,kind,extra,status) values ('1B17/2020-01-06/08:50','1B17','2020-01-06','08:50','UCB009','Lecture',false,'Absent')"),/row-level security/);
    await login(b);
    await db.exec("insert into daybook_records(id,batch,day,start_time,code,kind,extra,status) values ('extra-b','1A17','2020-01-06','10:00','UPH013','Lecture',true,'Cancelled')");
    await db.exec("insert into daybook_targets(target) values(70)");
    assert.deepEqual((await db.query('select id from daybook_records')).rows,[{id:'extra-b'}]);
    assert.deepEqual((await db.query('select target from daybook_targets')).rows,[{target:70}]);
    for(const table of ['daybook_records','daybook_targets']){
      assert.equal((await db.query('select * from '+table+' where owner=$1',[a])).rows.length,0);
      assert.equal((await db.query('delete from '+table+' where owner=$1 returning owner',[a])).rows.length,0);
    }
    assert.equal((await db.query("update daybook_records set status='Absent' where owner=$1 returning id",[a])).rows.length,0);
    await assert.rejects(db.query("update daybook_records set owner=$1 where id='extra-b'",[a]),/row-level security/);
    await login(a);
    assert.deepEqual((await db.query('select id,status from daybook_records')).rows,[{id:'extra-a',status:'Proxy'}]);
    assert.deepEqual((await db.query('select target from daybook_targets')).rows,[{target:85}]);
    await login(c);
    assert.equal((await db.query('select * from daybook_records')).rows.length,0);
    await assert.rejects(db.exec("insert into daybook_targets(target) values(75)"),/row-level security/);
    await db.exec("reset role; update auth.identities set identity_data=identity_data || '{\"email_verified\":false}'::jsonb");
    await login(a);
    assert.equal((await db.query('select * from daybook_records')).rows.length,0);
    await db.exec('reset role; set role anon');
    await assert.rejects(db.query('select * from daybook_records'),/permission denied/);
  } finally { await db.close(); }
});
