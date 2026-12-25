import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

// Called by the access suite after the live-session policies are installed.
export async function checkPermissions(db) {
  const rows = async (sql, ...args) => (await db.query(sql, args)).rows;
  const environments = ["Development", "Production", "Staging"];
  const owner = randomUUID(),
    member = randomUUID(),
    outsider = randomUUID();
  const sessions = new Map();
  await db.exec("reset role");
  for (const user of [owner, member, outsider]) {
    sessions.set(user, randomUUID());
    await rows(
      "insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())",
      user,
      user + "@example.test",
    );
    await rows(
      "insert into auth.sessions(id,user_id,aal) values ($1,$2,'aal1')",
      sessions.get(user),
      user,
    );
  }
  async function signIn(user) {
    await db.exec("set role authenticated; set test.aal='aal1'");
    await rows(
      "select set_config('test.uid',$1,false), set_config('test.sid',$2,false)",
      user,
      sessions.get(user),
    );
  }

  async function workspace(user) {
    await signIn(user);
    const [space] = await rows(
      "insert into workspaces(name) values ('Role checks') returning id",
    );
    return space.id;
  }
  async function seedSite(space, domain) {
    const [site] = await rows(
      "insert into sites(workspace,name,domain,platform) values ($1,$2,$2,'GoBase') returning id",
      space,
      domain,
    );
    for (const env of environments) {
      const token = "gb_" + randomBytes(32).toString("hex");
      const [entry] = await rows(
        "insert into items(site,env,kind,title,published) values ($1,$2,'entry','Article',true) returning id",
        site.id,
        env,
      );
      await rows(
        `insert into items(site,env,kind,title,data) values
        ($1,$2,'key','Read entries',jsonb_build_object('scope','entry','hash',encode(sha256(convert_to($3,'UTF8')),'hex')))`,
        site.id,
        env,
        token,
      );
      const [form] = await rows(
        `insert into items(site,env,kind,title,published,data) values
        ($1,$2,'form','Enquiry',true,'{"fields":[{"name":"Name","type":"text","required":true}]}') returning id`,
        site.id,
        env,
      );
      await rows(`select website_request($1,'{"Name":"Fixture"}')`, form.id);
      site[env] = { token, entry: entry.id };
    }
    return site;
  }

  const space = await workspace(owner);
  const assigned = await seedSite(space, "assigned.test");
  const sibling = await seedSite(space, "sibling.test");
  const external = await seedSite(await workspace(outsider), "external.test");
  const sites = [assigned, sibling, external];
  // Only the trusted writer populates the processed bucket.
  await db.exec("reset role");
  for (const site of sites) {
    for (const env of environments) {
      await rows(
        "insert into storage.objects values ('gobase',$1)",
        site.id + "/" + env + "/" + randomUUID(),
      );
    }
  }
  await db.exec("set role anon");
  for (const site of sites) {
    for (const env of environments) {
      const { token, entry } = site[env];
      const [result] = await rows(
        "select website_request(token=>$1) as entries",
        token,
      );
      assert.deepEqual(
        result.entries.map((row) => row.id),
        [entry],
      );
    }
  }

  async function check(role) {
    for (const site of sites) {
      const owns = role === "Owner" && site !== external;
      const assignedHere = site === assigned && role !== "Revoked";
      const read = owns || assignedHere;
      const admin = owns || (assignedHere && role === "Client admin");
      const edit = admin || (assignedHere && role === "Content editor");
      const label = role + " / " + site.id;
      const visible = (allowed) => (allowed ? environments : []);
      const envs = async (sql) =>
        (await rows(sql, site.id)).map((row) => row.env).sort();
      assert.deepEqual(
        await rows("select id from sites where id=$1", site.id),
        read ? [{ id: site.id }] : [],
        label + " / site",
      );
      for (const [kind, allowed] of [
        ["entry", read],
        ["submission", admin],
        ["key", owns],
      ]) {
        const actual = await rows(
          "select env from items where site=$1 and kind=$2 order by env",
          site.id,
          kind,
        );
        assert.deepEqual(
          actual.map((row) => row.env),
          visible(allowed),
          label + " / " + kind,
        );
      }
      assert.deepEqual(
        await envs(
          "update items set title='Edited' where site=$1 and kind='entry' returning env",
        ),
        visible(edit),
        label + " / edit",
      );
      assert.deepEqual(
        await envs(
          "update items set title='Edited form' where site=$1 and kind='form' returning env",
        ),
        visible(admin),
        label + " / form management",
      );
      assert.deepEqual(
        await envs(`select split_part(name,'/',2) as env from storage.objects
        where bucket_id='gobase' and split_part(name,'/',1)=$1`),
        visible(read),
        label + " / private files",
      );
      const [permissions] = await rows(
        "select can_process_image($1,'gobase') as media, can_process_image($1,'catalog') as catalog",
        site.id,
      );
      assert.deepEqual(permissions, { media: edit, catalog: admin }, label);
      if (!owns) {
        assert.deepEqual(
          await rows(
            "delete from items where site=$1 and kind='key' returning id",
            site.id,
          ),
          [],
          label,
        );
        await assert.rejects(
          rows(
            "insert into items(site,env,kind,title) values ($1,'Production','key','Denied')",
            site.id,
          ),
          { code: "42501" },
        );
      }
    }
  }

  await signIn(owner);
  await check("Owner");
  const roles = ["Viewer", "Content editor", "Client admin"];
  for (const role of roles) {
    await signIn(owner);
    const [invite] = await rows(
      "insert into access(site,email,role) values ($1,$2,$3) returning id",
      assigned.id,
      member + "@example.test",
      role,
    );
    await signIn(member);
    await rows("select accept_invite($1)", invite.id);
    await check(role);
    assert.deepEqual(await rows("select id from activity_log"), []);
    // An expired session must lose its rights even while the grant still exists.
    await db.exec("reset role");
    await rows(
      "update auth.sessions set not_after=now() where id=$1",
      sessions.get(member),
    );
    await signIn(member);
    await check("Revoked");
    await db.exec("reset role");
    await rows(
      "update auth.sessions set not_after=null where id=$1",
      sessions.get(member),
    );
    await signIn(member);
    assert.deepEqual(await rows("select id from sites"), [{ id: assigned.id }]);
    await signIn(owner);
    assert.deepEqual(
      await rows("delete from access where id=$1 returning id", invite.id),
      [invite],
    );
    await signIn(member);
    await check("Revoked");
  }
  await signIn(owner);
  const events = await rows(
    "select actor,operation from activity_log where workspace=$1 and operation in ('Invitation accepted','Access removed') order by created",
    space,
  );
  assert.deepEqual(
    events,
    Array(roles.length)
      .fill([
        { actor: member, operation: "Invitation accepted" },
        { actor: owner, operation: "Access removed" },
      ])
      .flat(),
  );
  console.log(
    "Final policies passed for owner, viewer, editor, client admin and revoked access across three sites and environments",
  );
}
