import { checkPermissions } from "./permissions.mjs";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const ids = [1, 2, 3].map((i) => "00000000-0000-4000-8000-00000000000" + i);
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamp);
insert into auth.users values ${ids.map((id, i) => "('" + id + "','" + i + "@example.org',now())").join(",")};
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;`);
await db.exec(readFileSync("supabase/migrations/001_foundation.sql", "utf8"));
const login = (i) =>
  db.exec("set role authenticated;set test.uid='" + ids[i] + "'");
const rows = async (q) => (await db.query(q)).rows;
await login(0);
const w = (
  await rows("insert into workspaces(name) values('Demo') returning id")
)[0].id;
const add =
  "insert into sites(workspace,name,domain,platform) values ('" +
  w +
  "','A','a.test','GoBase')";
await db.exec(add + ";" + add.replace("a.test", "b.test"));
const site = (await rows("select id from sites"))[0].id;
const invite =
  "insert into access(site,email) values ('" +
  site +
  "','1@example.org') returning id";
const code = (await rows(invite))[0].id;
const accept = "select accept_invite('" + code + "')";
await login(2);
await assert.rejects(rows(accept));
await login(1);
assert.equal((await rows("select * from workspaces")).length, 0);
await rows(accept);
await assert.rejects(rows(accept));
assert.deepEqual(await rows("select id from sites"), [{ id: site }]);
await assert.rejects(rows(add.replace("a.test", "c.test")));
await assert.rejects(rows(invite.replace("1@", "2@")));
await login(0);
await db.exec("delete from access");
await login(1);
assert.equal((await rows("select * from sites")).length, 0);
console.log(
  "Site isolation, wrong email, replay, insert restrictions and revocation passed",
);
assert.equal((await rows("select * from activity_log")).length, 0);
await login(0);
assert.equal((await rows("select * from activity_log")).length, 6);
console.log("Audit log isolation passed");
const fresh = (await rows(invite))[0].id;
const redeem = "select accept_invite('" + fresh + "')";
await db.exec("reset role; update auth.users set email_confirmed_at=null");
await login(1);
await assert.rejects(rows(redeem), /Invalid or expired/);
await db.exec(
  "reset role; update auth.users set email_confirmed_at=now(); update access set expires=now()-interval '1 hour'",
);
await login(1);
await assert.rejects(rows(redeem), /Invalid or expired/);
await db.exec("set role anon");
for (const table of ["workspaces", "sites", "access", "activity_log"]) {
  await assert.rejects(rows("select * from " + table), /permission denied/);
}
await assert.rejects(rows(redeem), /permission denied/);
console.log(
  "Unconfirmed email, expired invitation and anonymous access checks passed",
);
await db.exec(
  "reset role; create schema storage;create table storage.buckets(id text,name text, public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text,created_at timestamptz,updated_at timestamptz); alter table storage.objects enable row level security;update access set expires=now()+interval '1 hour'",
);
for (const file of ["002_restrict_event_trigger_rpc", "003_modules", "004_summary"])
  await db.exec(readFileSync("supabase/migrations/" + file + ".sql", "utf8"));
await login(0);
const make = (kind, body = "{}", env = "Production", published = true) =>
  rows(
    `insert into items(site,env,title,kind,data,published)values('${site}','${env}','Test','${kind}','${body}',${published}) returning id`,
  );
const formId = (
  await make(
    "form",
    JSON.stringify({
      fields: [{ name: "Email", type: "email", required: true }],
    }),
  )
)[0].id;
await make("entry", '{"slug":"one"}');
await make("entry", '{"slug":"two"}', "Staging");
await make("entry", '{"slug":"three"}', "Production", false);
await db.exec(
  `insert into items(site,env,title,kind,data)values('${site}','Production','Test','key',jsonb_build_object('scope','entry','hash',encode(sha256('test'::bytea),'hex')))`,
);
await db.exec("set role anon");
await assert.rejects(rows("select * from items"), /permission denied/);
const submit = (email) =>
  rows(`select website_request('${formId}','{"Email":"${email}"}')`);
await assert.rejects(submit("invalid"), /Check field/);
await submit("hello@example.org");
const read = "select website_request(token=>'test') as result";
assert.equal((await rows(read))[0].result.length, 1);
await login(1);
await rows(redeem);
assert.equal((await rows("select * from items")).length, 4);
await assert.rejects(make("entry"), /row-level security/);
assert.equal((await rows("delete from items returning id")).length, 0);
assert.equal((await rows("select * from sites")).length, 1);
await login(2);
assert.equal((await rows("select * from items")).length, 0);
await login(0);
assert.equal(
  Number(
    (
      await rows(`select replies from site_summary() where site_id='${site}'`)
    )[0].replies,
  ),
  1,
);
await db.exec("delete from items where kind='key'");
await assert.rejects(rows(read), /Invalid credential/);
console.log(
  "Module permissions, form validation, scoped reads, dashboard totals and revocation passed",
);
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/005_store.sql", "utf8"));
await login(0);
await db.exec(`update sites set modules=array['store'] where id='${site}'`);
const product = (env, published) =>
  rows(
    `insert into products(site,env,title,price,sale,currency,variants,published)values('${site}','${env}','Tee',25000,20000,'NGN','[{"sku":"A","stock":3}]',${published}) returning id`,
  );
const pid = (await product("Production", true))[0].id;
await product("Production", false);
await product("Staging", true);
await db.exec("set role anon");
const catalog = async () =>
  (await rows(`select catalog('${site}') as shop`))[0].shop;
assert.equal((await catalog()).products.length, 1);
const order = (qty) =>
  rows(
    `select request_order('${site}','${pid}','A',${qty},'Test','qa@example.test','Pickup') as id`,
  );
await assert.rejects(order(4));
const a = (await order(2))[0].id,
  b = (await order(2))[0].id;
await assert.rejects(rows("select * from store_orders"));
await login(1);
assert.equal((await rows("select * from store_orders")).length, 0);
assert.equal((await rows("select * from products")).length, 0);
await login(0);
assert.equal(
  Number((await rows("select total from store_orders"))[0].total),
  40000,
);
const advance = (id, status) =>
  db.exec(`update store_orders set status='${status}' where id='${id}'`);
await advance(a, "Confirmed");
await assert.rejects(advance(b, "Confirmed"), /Not enough stock/);
await advance(a, "Cancelled");
await advance(b, "Confirmed");
await advance(b, "Shipped");
await advance(b, "Completed");
await assert.rejects(advance(b, "Cancelled"));
await db.exec(`update sites set modules=array['form'] where id='${site}'`);
assert.equal(await catalog(), null);
console.log(
  "Catalog isolation, totals, fulfillment, stock and cancellation passed",
);
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/006_portals.sql", "utf8"));
await login(0);
const roles = (role) =>
  db.exec(`update access set role='${role}' where site='${site}'`);
await roles("Content editor");
await login(1);
await make("entry", '{"slug":"new"}');
await assert.rejects(make("key"));
await assert.rejects(make("collection"));
assert.equal((await rows("select * from products")).length, 0);
assert.equal(
  (await rows("update access set role='Client admin' returning id")).length,
  0,
);
await login(0);
await roles("Client admin");
const other = (await rows(`select id from sites where id <> '${site}'`))[0].id;
await login(1);
assert.equal((await rows("select * from store_orders")).length, 2);
assert.equal(
  (await rows("select * from items where kind='submission'")).length,
  1,
);
await product("Production", false);
await assert.rejects(make("key"));
await assert.rejects(
  rows(
    `insert into items(site,kind,env,title)values('${other}','entry','Production','private')`,
  ),
);
assert.equal(
  (await rows("update sites set public_content=true returning id")).length,
  0,
);
assert.equal(
  (await rows("update workspaces set mode='Agency' returning id")).length,
  0,
);
await login(0);
const feed = async () =>
  (await rows(`select site_content('${site}') as info`))[0].info;
assert.equal(await feed(), null);
await db.exec(
  `update sites set public_content=true,modules=array['entry'] where id='${site}';delete from access`,
);
await db.exec("set role anon");
assert.equal((await feed()).entries.length, 2);
await login(1);
assert.equal((await rows("select * from store_orders")).length, 0);
await assert.rejects(make("entry"));
console.log(
  "Portal roles, isolation, revocation and public content opt-in passed",
);
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/007_import.sql", "utf8"));
const fixture = ["ABC", "DEF"].map((title) => ({
  title,
  price: 500,
  currency: "NGN",
  published: true,
  variants: [{ sku: title, stock: 0, untracked: true }],
  images: [],
}));
const runBatch = () =>
  rows(
    `select import_catalog('${site}','Production','test','${JSON.stringify(fixture)}') as id`,
  );
await login(1);
await assert.rejects(runBatch());
await login(0);
const batch = (await runBatch())[0].id;
await assert.rejects(runBatch());
await db.exec("update products set price=501 where title='ABC'");
assert.equal((await rows(`select undo_import('${batch}') as n`))[0].n, 1);
await db.exec("reset role");
const emailMigration = readdirSync("supabase/migrations").find((file) =>
  file.endsWith("_order_email_notifications.sql"),
);
await db.exec(readFileSync("supabase/migrations/" + emailMigration, "utf8"));
await db.exec(
  "insert into gobase_private.order_email_worker values (true,encode(sha256(convert_to('test-secret','UTF8')),'hex'))",
);
await login(1);
const enableMail = () =>
  rows(
    `insert into store_email_settings(site,owner_enabled,owner_email,customer_enabled) values('${site}',true,'orders@example.test',true)`,
  );
await assert.rejects(enableMail());
await login(0);
await enableMail();
await login(1);
assert.deepEqual(await rows("select * from store_email_settings"), []);
await db.exec("reset role; set role anon");
await assert.rejects(rows("select lease_order_emails('wrong',null)"));
await db.exec("reset role");
await db.exec(`update sites set modules=array['store'] where id='${site}'`);
await db.exec("set role anon");
const receipt = (
  await rows(
    `select request_order('${site}',(catalog('${site}')->'products'->0->>'id')::uuid,'ABC',1,'Test','qa@example.test','Pickup') as id`,
  )
)[0].id;
const leaseMail = async () =>
  (
    await rows(
      `select lease_order_emails('test-secret','${receipt}') as messages`,
    )
  )[0].messages;
const emails = await leaseMail();
assert.deepEqual(emails.map((message) => message.recipient).sort(), [
  "orders@example.test",
  "qa@example.test",
]);
assert.deepEqual(await leaseMail(), []);
for (const message of emails)
  await db.exec(
    `select finish_order_email('test-secret','${message.id}','${message.lease}',true)`,
  );
await db.exec("reset role");
assert.equal(
  (
    await rows(
      "select count(*)::int as n from gobase_private.order_email_outbox where sent_at is not null",
    )
  )[0].n,
  2,
);
console.log(
  "Per-store email permissions, transactional queue and worker leases passed",
);
const shopifyMigration = readdirSync("supabase/migrations").find((file) =>
  file.endsWith("_shopify_platform.sql"),
);
await db.exec(readFileSync("supabase/migrations/" + shopifyMigration, "utf8"));
await login(0);
const shopifySite = add.replace("GoBase", "Shopify");
await assert.rejects(rows(shopifySite.replace("a.test", "example.test")));
await rows(shopifySite.replace("a.test", "pilot-gobase.myshopify.com"));
assert.equal(
  (
    await rows(
      "select platform from sites where domain='pilot-gobase.myshopify.com'",
    )
  )[0].platform,
  "Shopify",
);
console.log("Shopify site registration and hostname constraint passed");
await db.exec("reset role");
const collectionsMigration = readdirSync("supabase/migrations").find((file) =>
  file.endsWith("_collections_rest.sql"),
);
await db.exec(
  readFileSync("supabase/migrations/" + collectionsMigration, "utf8"),
);
await login(0);
await db.exec(
  `update sites set modules=array['collection'] where id='${site}'`,
);
const schema = JSON.stringify({
  fields: [
    { name: "Email", type: "email", required: true },
    { name: "Hours", type: "number", required: false },
  ],
});
const col = (await make("collection", schema))[0].id;
const staging = (await make("collection", schema, "Staging"))[0].id;
const otherSite = (
  await rows(`select id from sites where workspace='${w}' and domain='b.test'`)
)[0].id;
await db.exec(
  `update sites set modules=array['collection'] where id='${otherSite}'`,
);
const otherCollection = (
  await rows(
    `insert into items(site,env,kind,title,data) values('${otherSite}','Production','collection','Other','${schema}') returning id`,
  )
)[0].id;
const credential = async (scope, char) => {
  const token = "gb_" + char.repeat(64);
  const [{ id }] = await rows(
    `insert into items(site,env,kind,title,data) values('${site}','Production','key','REST key',jsonb_build_object('scope','${scope}','hash',encode(sha256(convert_to('${token}','UTF8')),'hex'))) returning id`,
  );
  return { token, id };
};
const write = await credential("record_write", "a");
const reader = await credential("record", "b");
await db.exec("set role anon");
async function records(
  method,
  key = write.token,
  collection = col,
  id = null,
  payload = null,
  cursor = null,
  limit = 20,
) {
  return (
    await db.query(
      "select collection_records($1,$2,$3,$4,$5,$6,$7) as result",
      [
        key,
        collection,
        id,
        method,
        payload === null ? null : JSON.stringify(payload),
        cursor,
        limit,
      ],
    )
  ).rows[0].result;
}
await assert.rejects(records("GET", "gb_" + "f".repeat(64)), /Invalid key/);
await assert.rejects(
  records("POST", reader.token, col, null, { title: "Blocked", data: {} }),
  /Key scope denied/,
);
await assert.rejects(
  records("GET", write.token, staging),
  /Collection not found/,
);
await assert.rejects(
  records("GET", write.token, otherCollection),
  /Collection not found/,
);
await assert.rejects(
  records("POST", write.token, col, null, {
    title: "Invalid",
    data: { Email: "bad" },
  }),
  /Check field/,
);
const draft = await records("POST", write.token, col, null, {
  title: "Draft",
  data: { Email: "demo@example.org", Hours: "2" },
});
assert.equal(draft.published, false);
assert.deepEqual((await records("GET", reader.token)).records, []);
await assert.rejects(
  records("GET", reader.token, col, draft.id),
  /Record not found/,
);
const updated = await records("PATCH", write.token, col, draft.id, {
  data: { Hours: "3" },
  published: true,
});
assert.deepEqual(updated.data, { Email: "demo@example.org", Hours: "3" });
assert.equal(
  (await records("GET", reader.token, col, draft.id)).published,
  true,
);
const second = await records("POST", write.token, col, null, {
  title: "Second",
  data: { Email: "two@example.org" },
  published: true,
});
const page = await records("GET", reader.token, col, null, null, null, 1);
assert.equal(page.records.length, 1);
assert.ok(page.nextCursor);
const following = await records(
  "GET",
  reader.token,
  col,
  null,
  null,
  page.nextCursor,
  1,
);
assert.equal(following.records.length, 1);
assert.notEqual(following.records[0].id, page.records[0].id);
assert.equal(following.nextCursor, null);
await assert.rejects(
  records("DELETE", reader.token, col, second.id),
  /Key scope denied/,
);
await records("DELETE", write.token, col, second.id);
await assert.rejects(
  records("GET", write.token, col, second.id),
  /Record not found/,
);
await db.exec("reset role");
await db.exec(
  `update gobase_private.collection_api_budget set requests=60 where key_id='${reader.id}'`,
);
await db.exec("set role anon");
await assert.rejects(records("GET", reader.token), /Rate limit reached/);
await login(0);
await db.exec(`delete from items where id='${write.id}'`);
await db.exec("set role anon");
await assert.rejects(records("GET", write.token), /Invalid key/);
console.log(
  "Collections REST CRUD, validation, pagination, scope, revocation, and rate limit passed",
);
await db.exec("reset role");
const formFeedbackMigration = readdirSync("supabase/migrations").find((file) =>
  file.endsWith("_form_rate_limit_feedback.sql"),
);
await db.exec(
  readFileSync("supabase/migrations/" + formFeedbackMigration, "utf8"),
);
await login(0);
const rateForm = (
  await make(
    "form",
    JSON.stringify({
      fields: [{ name: "Email", type: "email", required: true }],
    }),
  )
)[0].id;
await db.exec("set role anon");
const formSubmit = (payload) =>
  db.query("select website_request($1,$2) as result", [
    rateForm,
    JSON.stringify(payload),
  ]);
await assert.rejects(formSubmit({ Email: 123 }), { code: "22023" });
await assert.rejects(formSubmit({ Email: "bad" }), /Check field/);
for (let n = 0; n < 15; n++)
  await formSubmit({ Email: `valid${n}@example.test` });
await assert.rejects(formSubmit({ Email: "limited@example.test" }), {
  code: "PT429",
});
console.log(
  "Public form feedback, scalar validation and per-form rate limit passed",
);
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/20261220131708_v1_private_controls.sql", "utf8"));
for (const table of ["collection_api_budget", "order_email_worker", "order_email_outbox"]) {
  const [policy] = await rows(
    `select relrowsecurity from pg_class where oid='gobase_private.${table}'::regclass`,
  );
  assert.equal(policy.relrowsecurity, true);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(rows("select * from gobase_private." + table), { code: "42501" });
    await db.exec("reset role");
  }
}
await db.exec("set role anon");
await leaseMail();
await login(0);
const pending = (await rows(invite.replace("1@", "audit@")))[0].id;
await rows(`update access set role='Content editor' where id='${pending}'`);
assert.equal((await rows("select * from activity_log where operation='Role changed from Viewer to Content editor'")).length, 1);
console.log("Private table protection and role audit passed");
await db.exec(`reset role;
  create table auth.mfa_factors(user_id uuid, status text);
  create function auth.jwt() returns jsonb language sql stable as $$
    select jsonb_build_object('aal', current_setting('test.aal', true))
  $$;`);
await db.exec(readFileSync("supabase/migrations/20261220131923_v1_mfa.sql", "utf8"));
await login(0);
await db.exec("set test.aal='aal1'");
assert.ok((await rows("select id from workspaces")).length);
await db.exec(`reset role; insert into auth.mfa_factors values ('${ids[0]}','verified')`);
await login(0);
assert.deepEqual(await rows("select id from workspaces"), []);
assert.deepEqual(await rows("select id from sites"), []);
await assert.rejects(rows("insert into workspaces(name) values ('Restricted')"), { code: "42501" });
await db.exec("set test.aal='aal2'");
assert.ok((await rows("select id from workspaces")).length);
console.log("MFA enrollment, restricted access and elevated session passed");
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/20261220140230_validated_images.sql", "utf8"));
const canProcess = async (bucket) =>
  (await db.query("select can_process_image($1,$2) as allowed", [site, bucket])).rows[0].allowed;
await login(0);
assert.equal(await canProcess("catalog"), true);
await db.exec("set test.aal='aal1'");
assert.equal(await canProcess("catalog"), false);
await db.exec("set test.aal='aal2'");
await rows(`delete from access where site='${site}'`);
await rows(`insert into access(site,email,role) values ('${site}','1@example.org','Content editor')`);
await db.exec(`reset role; update access set member='${ids[1]}' where site='${site}'`);
await login(1);
assert.equal(await canProcess("gobase"), true);
assert.equal(await canProcess("catalog"), false);
await login(0);
await rows(`delete from access where site='${site}'`);
await login(1);
assert.equal(await canProcess("gobase"), false);
console.log("Image permissions, MFA, and revocation passed");
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/20261220142646_account_privacy.sql", "utf8"));
await db.exec("alter table items disable trigger check_item");
await db.exec(`update items set updated=now()-interval '100 days' where kind='submission' and site='${site}'`);
await db.exec("alter table items enable trigger check_item");
await login(1);
await rows("insert into account_deletion_requests(account) values(auth.uid())");
await assert.rejects(rows(`insert into account_deletion_requests(account) values('${ids[2]}')`));
const preview = () => rows(`select review_enquiries('${site}','Production',90) as result`);
await assert.rejects(preview());
await login(0);
assert.deepEqual(await rows("select * from account_deletion_requests"), []);
assert.deepEqual(await rows("delete from account_deletion_requests returning account"), []);
const reviewed = (await preview())[0].result.ids;
assert.ok(reviewed.length);
const purge = async (stage) => (await db.query(
  "select review_enquiries($1,$2,90,$3::uuid[]) as result",
  [site, stage, reviewed],
)).rows[0].result.removed;
assert.equal(await purge("Staging"), 0);
assert.equal(await purge("Production"), reviewed.length);
assert.equal(await purge("Production"), 0);
await login(1);
assert.equal((await rows("delete from account_deletion_requests returning account")).length,1);
console.log("Private deletion requests, cancellation and scoped enquiry cleanup passed");

// Check the pre-console policies before adding live sessions.
await login(0);
await db.exec("set test.aal='aal2'");
await db.exec(`insert into items(site,env,kind,title,data) values
 ('${other}','Production','entry','Private tenant content','{"slug":"private"}')`);
await db.exec(`reset role;
 grant usage on schema storage to authenticated;
 grant select,insert,update,delete on storage.objects to authenticated;
 insert into storage.objects values ('gobase','${other}/private.png');`);
for (const role of ['Viewer', 'Content editor', 'Client admin']) {
  await login(0);
  await db.exec(`delete from access where site='${site}';
    insert into access(site,email,role) values ('${site}','1@example.org','${role}')`);
  await db.exec(`reset role; update access set member='${ids[1]}' where site='${site}'`);
  await login(1);
  assert.equal((await rows(`select id from sites where id='${site}'`)).length, 1);
  for (const table of ['items','products','store_orders','store_email_settings']) {
    assert.deepEqual(await rows(`select * from ${table} where site='${other}'`), []);
    try {
      assert.deepEqual(await rows(`delete from ${table} where site='${other}' returning *`), []);
    } catch (error) { assert.equal(error.code, '42501'); }
  }
  assert.deepEqual(await rows(`select * from sites where id='${other}'`), []);
  assert.deepEqual(await rows("select * from items where kind='key'"), []);
  assert.deepEqual(await rows("select * from storage.objects"), []);
  assert.deepEqual(await rows(`update items set title='Unauthorized' where site='${other}' returning id`), []);
  await assert.rejects(rows(`insert into items(site,env,kind,title,data) values ('${other}','Production','entry','Unauthorized','{"slug":"blocked"}')`));
  await assert.rejects(rows(`insert into storage.objects values ('gobase','${other}/blocked.png')`));
  await login(0);
  await db.exec(`delete from access where site='${site}'`);
  await login(1);
  assert.deepEqual(await rows("select * from sites"), []);
  assert.deepEqual(await rows("select * from items"), []);
  assert.deepEqual(await rows("select * from products"), []);
  assert.deepEqual(await rows("select * from store_orders"), []);
  console.log(role + " cross-site reads, writes, private files, keys and revocation passed");
}

await db.exec(`reset role;
alter table auth.users add column created_at timestamptz default now();
alter table auth.mfa_factors add column id uuid default gen_random_uuid();
create table auth.sessions(id uuid,user_id uuid,aal text,factor_id uuid,not_after timestamptz,oauth_client_id uuid);
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select jsonb_build_object('aal',current_setting('test.aal'),'session_id',current_setting('test.sid')) $$;`);
await db.exec(readFileSync("supabase/migrations/20261221100000_founder_console.sql", "utf8"));
const snapshot = "select founder_snapshot() as result";
await db.exec(`insert into gobase_private.founders values ('${ids[0]}');
insert into auth.sessions values ('${ids[1]}','${ids[0]}','aal2','${ids[2]}',null,null);
insert into auth.mfa_factors(user_id,status,id) values ('${ids[0]}','verified','${ids[2]}');
set test.sid='${ids[1]}';set test.aal='aal2';set role anon;`);
await assert.rejects(rows(snapshot),/permission denied/);
await login(1);
await assert.rejects(rows(snapshot),/insufficient_privilege|insufficient privilege|42501/i);
await assert.rejects(rows("insert into gobase_private.founders values(auth.uid())"),/permission denied/);
await login(0);
await db.exec("set test.aal='aal1'");
assert.deepEqual((await rows(snapshot))[0].result,{challenge:true});
await db.exec("set test.aal='aal2'");
const report=(await rows(snapshot))[0].result;
assert.equal(report.week.length,7);
assert.ok(report.users>=3);
assert.ok(!JSON.stringify(report).includes('@example.org'));
{
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/20261221120000_console_tasks.sql", "utf8"));
const task=async (cmd,id=null)=>(await db.query("select console_task($1,$2) as value",[cmd,id])).rows[0].value;
await db.exec("set role anon");
await assert.rejects(task("list"));
await login(1);
await assert.rejects(task("report"));
await login(0);
await db.exec("set test.aal='aal1'");
await assert.rejects(task("list"));
await db.exec("set test.aal='aal2'");
await assert.rejects(task("delete"));
const preview=(await task("report")).history[0];
assert.equal(preview.result,null);
await db.exec(`reset role;insert into auth.sessions values ('${ids[2]}','${ids[0]}','aal2','${ids[2]}',null,null);
set test.sid='${ids[2]}';`);
await login(0);
await assert.rejects(task("approve",preview.id));
await db.exec(`set test.sid='${ids[1]}'`);
await assert.rejects(rows("delete from gobase_private.console_tasks"));

assert.equal((await task("approve",preview.id)).history[0].result.Users,report.users);
await assert.rejects(task("approve",preview.id));
const diagnostic=(await task("diagnostics")).history[0];
assert.equal((await task("cancel",diagnostic.id)).history[0].status,"Cancelled");
await assert.rejects(task("approve",diagnostic.id));
const stale=(await task("diagnostics")).history[0];
await db.exec(`reset role; update gobase_private.console_tasks set created=now()-interval '4 minutes' where id='${stale.id}';
update gobase_private.order_email_outbox set sent_at=null, available_at=now()+interval '5 minutes' where id='${emails[0].id}'`);
await login(0);
await assert.rejects(task("approve",stale.id));
await assert.rejects(task("retry",emails[1].id));
const retry=(await task("retry",emails[0].id)).history[0];
await assert.rejects(task("approve",retry.id));
await db.exec(`reset role;create or replace function auth.jwt() returns jsonb language sql stable as $$
 select jsonb_build_object('aal',current_setting('test.aal'),'session_id',current_setting('test.sid'),
 'amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch from now())))) $$;`);
await login(0);
assert.equal((await task("approve",retry.id)).history[0].status,"Queued for worker");
await assert.rejects(task("approve",retry.id));
assert.equal((await task("list")).queue,null);
assert.equal((await task("approve",(await task("diagnostics")).history[0].id)).history[0].result["Due for worker"],1);
console.log("Task approval, expiry, cancellation, fresh MFA, queue eligibility and replay tests passed");
}
{
await db.exec("reset role; alter table auth.users add column banned_until timestamptz;");
await db.exec(readFileSync("supabase/migrations/20261221150000_console_operations.sql","utf8"));
const op=async(cmd="read",id=null,value=null)=>(await db.query("select console_operations($1,$2,$3) as r",[cmd,id,value])).rows[0].r;
const ticket=async(cmd,id=null,body=null)=>(await db.query("select support_inbox($1,$2,'Setup help',$3) as r",[cmd,id,body])).rows[0].r;
await db.exec("set role anon");
await assert.rejects(op());
await assert.rejects(ticket("list"));
await login(1);
await assert.rejects(op());
await ticket("new",null,"Example");
const ticketId=(await ticket("list")).tickets[0].id;
await login(2);
await assert.rejects(ticket("urgent",ticketId));await assert.rejects(ticket("list",ticketId));
await assert.rejects(ticket("reply",ticketId,"private"));
await login(0);
assert.equal((await op()).tickets,1);
await ticket("urgent",ticketId);
assert.equal((await op()).urgent,1);
await db.exec(`reset role;insert into public.access(site,email,member) values ('${site}','1@example.org','${ids[1]}')`);
await login(0);
const member=(await op()).directories.Members.find(r=>r.account===ids[1].slice(0,8));
await assert.rejects(op("Change role",member._id,"Founder"));
assert.equal((await op("Change role",member._id,"Content editor")).directories.Members.find(r=>r._id===member._id).role,"Content editor");
await op("Revoke access",member._id);
await assert.rejects(op("Revoke access",member._id));
assert.equal((await ticket("reply",ticketId,"Response")).length,2);
await ticket("resolve",ticketId);
assert.equal((await op()).tickets,0);
await assert.rejects(op("Suspend",ids[0]));
await assert.rejects(op("Revoke session",ids[1]));
await op("Grant support",ids[1]);
await op("Remove support",ids[1]);
await op("Suspend",ids[1]);
await login(1);
await assert.rejects(ticket("list"));
await login(0);
await op("Reactivate",ids[1]);
await op("Enable",null,"Maintenance");
assert.equal((await rows("select dashboard_maintenance() paused"))[0].paused,true);
await op("Disable",null,"Maintenance");
assert.equal((await rows("select dashboard_maintenance() paused"))[0].paused,false);
await op("Disable",null,"WordPress registration");
await assert.rejects(rows(add.replace("a.test","new-wp.test").replace("GoBase","WordPress")),/paused/);
await op("Enable",null,"Morning briefing");
await db.exec("reset role;select gobase_private.morning_report();select gobase_private.morning_report()");
await login(0);
assert.equal((await op()).directories.Briefings.length,1);
const copy=(await op("Create snapshot")).directories.Recovery[0];
assert.notEqual((await op("Rehearse restore",copy._id)).directories.Recovery[0].rehearsal,"Not tested");
await op("Disable",null,"Ticket intake");
await login(1);
await assert.rejects(ticket("new",null,"Example"));
console.log("Support isolation, staff, suspension, feature flags, briefings and configuration rehearsal passed");
}
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/20261221180000_security_controls.sql","utf8"));
{
  const context = "select console_report_context() as data";
  const budget = "select operation_budget('images') as ok";
  await db.exec("set role anon");
  assert.equal((await rows("select dashboard_maintenance() as paused"))[0].paused,false);
  for (const q of [snapshot,context,budget,"select console_task('list')","select console_operations()","select support_inbox()"]) {
    await assert.rejects(rows(q),/permission denied/);
  }
  await login(0);
  assert.ok((await rows("select id from sites")).length);
  assert.ok((await rows("select console_task('list') as data"))[0].data.history);
  assert.ok((await rows("select support_inbox() as data"))[0].data.staff);
  await rows("select console_operations('Disable',null,'AI analysis')");
  await assert.rejects(rows(context),{code:"PT503"});
  await rows("select console_operations('Enable',null,'AI analysis')");
  await db.exec("set test.aal='aal1'");
  assert.deepEqual(await rows("select id from sites"),[]);
  await assert.rejects(rows(context),{code:"42501"});
  await db.exec("set test.aal='aal2'");
  const data=(await rows(context))[0].data;
  assert.deepEqual(Object.keys(data).sort(),["at","pending","reviews","users","websites","week","workspaces"]);
  // Eleven operations in one statement also avoid depending on prior requests.
  await assert.rejects(rows("select console_report_context() from generate_series(1,11)"),{code:"PT429"});
  const original = ids[0]+"/"+site+"/catalog/Production/"+ids[1];
  await rows(`insert into storage.objects values ('image-inbox','${original}')`);
  assert.equal((await rows("select name from storage.objects where bucket_id='image-inbox'")).length,1);
  for (const bucket of ["gobase","catalog"]) {
    await assert.rejects(rows(`insert into storage.objects values ('${bucket}','${site}/${ids[1]}')`),{code:"42501"});
  }
  assert.equal((await rows(budget))[0].ok,true);
  await assert.rejects(rows("delete from gobase_private.request_budget"),{code:"42501"});
  await login(1);
  await assert.rejects(rows(budget),{code:"42501"});
  await db.exec(`reset role;insert into auth.sessions values ('${ids[0]}','${ids[1]}','aal1',null,null,null);
    set test.sid='${ids[0]}';set test.aal='aal1';`);
  await login(1);
  assert.equal((await rows(budget))[0].ok,true);
  await assert.rejects(rows(context),{code:"42501"});
  assert.deepEqual(await rows("select id from sites"),[]);
  await db.exec(`reset role;update auth.sessions set not_after=now()-interval '1 day' where id='${ids[0]}'`);
  await login(1);
  await assert.rejects(rows(budget),{code:"42501"});
  await assert.rejects(rows("select support_inbox()"),{code:"42501"});
  await db.exec(`set test.sid='${ids[1]}';set test.aal='aal2'`);
  console.log("Live sessions, least privilege, AI metrics, account limits, MFA and expiry passed");
}
await db.exec("reset role;delete from auth.sessions");
await login(0);
assert.deepEqual(await rows("select id from sites"),[]);
assert.deepEqual(await rows("select name from storage.objects where bucket_id='image-inbox'"),[]);
await assert.rejects(rows(snapshot));
console.log("Founder isolation, MFA, redaction and session revocation passed");
await db.exec("reset role");
await db.exec(readFileSync("supabase/migrations/20261226013000_expired_uploads.sql", "utf8"));
{
  const name = [ids[0],site,'catalog','Production',ids[2]].join('/');
  await db.exec(`insert into storage.objects values
    ('image-inbox','${name}',now()-interval '25 hours',now()-interval '25 hours'),
    ('image-inbox','${name.replace(ids[2],ids[0])}',now()-interval '25 hours',now()),
    ('gobase','${name}',now()-interval '25 hours',now()-interval '25 hours'),
    ('catalog','${name}',now()-interval '25 hours',now()-interval '25 hours')`);
  const q="select name from public.expired_image_uploads()";
  assert.deepEqual(await rows(q),[{name}]);
  for (const role of ['anon','authenticated']) {
    await db.exec('set role '+role);
    await assert.rejects(rows(q),{code:'42501'});
  }
  await db.exec('reset role');
}
await checkPermissions(db);
await db.close();
