"use strict";

const assert = require("node:assert/strict");
const { student } = require("./college");
const Invite = require("../src/models/alumni-invite");
const { Message } = require("../src/models/chat");

module.exports = async function messaging({
  t, read, get, post, origin, request, cookieValue, login, external, reviewer, id, listing, setScanner
}) {
  const graduate = { sub: "500000000000000000005", email: "fictional.mentor@gmail.com", hd: undefined };
  const details = {
    name: "Example Graduate", course: "MCA", year: 2020, email: graduate.email, checkedDegree: true, checkedIdentity: true
  };
  const me = await login(student);
  const other = await login({ ...student, sub: "300000000000000000003", email: "2628mca0001@kiet.edu" });
  const otherId = (await read("session", other)).profileId;
  const upload = (peer, cookie, data) => request("/api/v1/chats/" + peer + "/files", {
    origin, cookie, "content-type": "application/octet-stream", "X-Campus-Request": "1"
  }, Buffer.from(data));

  async function signIn(person, code = "", denied = false) {
    const start = await request("/auth/alumni/start", { origin, "content-type": "application/x-www-form-urlencoded" },
      new URLSearchParams({ code }).toString());
    const cookie = cookieValue(start, "login");
    const url = new URL(start.headers.get("location"));
    assert.equal(url.searchParams.get("hd"), null);
    assert.equal(url.searchParams.get("client_id"), "graduates.test");
    const callback = new URL(external.callback(url.href, person));
    const result = await request(callback.pathname + callback.search, { cookie });
    assert.equal(result.headers.get("location"), denied ? "/?error=alumni" : "/");
    if (!denied) return cookieValue(result, "session");
  }

  async function invite() {
    const res = await post("alumni-invites", reviewer, details);
    assert.equal(res.status, 201);
    const { code } = await res.json();
    assert.match(code, /^[\w-]{32}$/);
    return code;
  }

  let mentor, mentorId, fileId;
  await t.test("only staff can issue invitations after both checks, expired and revoked codes fail", async () => {
    assert.equal((await post("alumni-invites", me, details)).status, 403);
    assert.equal((await get("alumni-invites", me)).status, 403);
    for (const invalid of [{ checkedDegree: false }, { checkedIdentity: false }, { year: 2200 },
      { email: "staff@kiet.edu" }, { name: "fake@example.org" }, { document: "scan" }]) {
      assert.equal((await post("alumni-invites", reviewer, { ...details, ...invalid })).status, 400);
    }
    await signIn(graduate, "", true);
    const expired = await invite();
    await Invite.updateOne({ _id: details.email }, { expiresAt: new Date(0) });
    await signIn(graduate, expired, true);
    const revoked = await invite();
    const list = await read("alumni-invites", reviewer);
    assert.equal(list.data.length, 1);
    assert.doesNotMatch(JSON.stringify(list), /code|Hash/);
    assert.equal((await post("alumni-invites/" + list.data[0].inviteId + "/revoke", reviewer, {})).status, 204);
    await signIn(graduate, revoked, true);
  });

  await t.test("matching verified personal Gmail and one-time code required, returning mentor can sign in", async () => {
    const code = await invite();
    assert.equal((await post("alumni-invites", reviewer, details)).status, 409);
    for (const change of [{ email: "other@gmail.com" }, { email_verified: false }, { hd: "kiet.edu" }, { aud: "example.test" }]) {
      await signIn({ ...graduate, ...change }, code, true);
    }
    await signIn(graduate, code);
    await signIn(graduate, code, true);
    mentor = await signIn(graduate);
    const session = await read("session", mentor);
    assert.equal(session.name, details.name);
    assert.equal(session.role, "alumni");
    mentorId = session.profileId;
    assert.equal((await get("reviews", mentor)).status, 403);
    assert.equal((await get("profiles", mentor)).status, 403);
    assert.equal((await get("chats", reviewer)).status, 403);
    assert.equal((await get("chats")).status, 401);
    assert.equal((await post("alumni-invites", reviewer, details)).status, 409);
  });

  await t.test("opt-in mentor guidance contains no automatic phone or email details", async () => {
    assert.equal((await post("chats/" + mentorId, me, { text: "Hi" })).status, 404);
    for (const guidance of ["", "phone +00 00000 00000", "hello@example.org"]) {
      assert.equal((await post("me/profile", mentor, { ...listing, guidance })).status, 400);
    }
    const guidance = "Try a small project first.";
    assert.equal((await post("me/profile", mentor, { ...listing, guidance })).status, 204);
    const result = await read("profiles?role=alumni", me);
    assert.deepEqual(result.data, [{ id: mentorId, name: details.name, role: "alumni", batch: details.year,
      department: details.course, skills: listing.skills, headline: listing.headline, guidance, verification: "verified" }]);
  });

  await t.test("students message immediately and mentors can reply without browsing students", async () => {
    const path = "chats/" + mentorId;
    assert.equal((await post("chats/" + id, mentor, { text: "Hi" })).status, 404);
    assert.equal((await post("chats/" + id, me, { text: "Hi" })).status, 404);
    assert.equal((await post(path, me, { text: " " })).status, 400);
    assert.equal((await post(path, me, { text: "Hi", sender: otherId })).status, 400);
    assert.equal((await post(path, me, { text: "Hello mentor" })).status, 201);
    const inbox = await read("chats", mentor);
    assert.equal(inbox.data[0].id, id);
    assert.doesNotMatch(JSON.stringify(inbox), /@|email|phone|sub/);
    assert.equal((await read("chats/" + id, mentor)).data[0].text, "Hello mentor");
    assert.equal((await post("chats/" + id, mentor, { text: "Welcome!" })).status, 201);
    assert.deepEqual((await read(path, me)).data.map(m => m.mine), [true, false]);
    assert.equal((await read(path, other)).data.length, 0);
  });

  await t.test("server checks bytes and scanner results, private downloads are scoped to both members", async () => {
    assert.equal((await upload(mentorId, me, "<script>alert(0)</script>")).status, 415);
    assert.equal((await upload(mentorId, me, "scanner down")).status, 503);
    assert.equal((await upload(mentorId, me, Buffer.alloc(8388609))).status, 413);
    assert.equal((await upload(mentorId, me, "Example text")).status, 201);
    const file = (await read("chats/" + id, mentor)).data.at(-1);
    assert.equal(file.format, "txt");
    assert.equal(file.bytes, undefined);
    fileId = file.id;
    const path = "chats/" + id + "/files/" + fileId;
    const download = await get(path, mentor);
    assert.match(download.headers.get("content-disposition"), /^attachment/);
    assert.equal(download.headers.get("cache-control"), "no-store");
    assert.equal(await download.text(), "Example text");
    assert.equal((await get(path, other)).status, 404);
    assert.equal((await get(path, reviewer)).status, 403);
    assert.equal((await get(path)).status, 401);
  });

  await t.test("block hides profiles, conversations and old files both ways, only the blocker can undo it", async () => {
    assert.equal((await post("chats/" + id + "/block", mentor, { blocked: true })).status, 204);
    assert.equal((await post("chats/" + mentorId + "/block", me, { blocked: false })).status, 204);
    assert.equal((await read("chats", me)).data.length, 0);
    assert.equal((await read("chats", mentor)).data[0].blocked, true);
    assert.equal((await get("profiles/" + mentorId, me)).status, 404);
    assert.equal((await read("profiles?role=alumni", me)).data.length, 0);
    for (const [cookie, peer] of [[me, mentorId], [mentor, id]]) {
      const path = "chats/" + peer;
      assert.equal((await get(path, cookie)).status, 404);
      assert.equal((await post(path, cookie, { text: "Blocked" })).status, 404);
      assert.equal((await upload(peer, cookie, "Blocked")).status, 404);
      assert.equal((await get(path + "/files/" + fileId, cookie)).status, 404);
    }
    assert.equal((await post("chats/" + id + "/block", mentor, { blocked: false })).status, 204);
    assert.equal((await read("chats/" + mentorId, me)).data.length, 3);
    await Message.updateOne({ _id: fileId }, { expiresAt: new Date(0) });
    assert.equal((await get("chats/" + id + "/files/" + fileId, mentor)).status, 404);
    assert.equal((await read("chats/" + mentorId, me)).data.length, 2);
  });

  await t.test("student can block before sending and unblocking restores direct chat", async () => {
    const path = "chats/" + otherId;
    assert.equal((await post(path + "/block", me, { blocked: true })).status, 204);
    assert.equal((await get("profiles/" + id, other)).status, 404);
    assert.equal((await post("chats/" + id, other, { text: "Hi" })).status, 404);
    assert.equal((await post(path + "/block", me, { blocked: false })).status, 204);
    assert.equal((await post(path, me, { text: "Hi" })).status, 201);
    assert.equal((await read("chats/" + id, other)).data[0].text, "Hi");
  });

  await t.test("independent blocks require both people to unblock", async () => {
    const first = "chats/" + otherId;
    const second = "chats/" + id;
    assert.equal((await post(first + "/block", me, { blocked: true })).status, 204);
    assert.equal((await post(second + "/block", other, { blocked: true })).status, 204);
    assert.equal((await post(first + "/block", me, { blocked: false })).status, 204);
    assert.equal((await get(first, me)).status, 404);
    assert.equal((await post(second + "/block", other, { blocked: false })).status, 204);
    assert.equal((await read(first, me)).data[0].text, "Hi");
  });

  await t.test("user limits and history pagination keep other conversations separate", async () => {
    const path = "chats/" + id;
    for (let i = 0; i < 29; i++) {
      assert.equal((await post(path, other, { text: "Note " + i })).status, 201);
    }
    // The blocked attempt above also consumed one slot.
    assert.equal((await post(path, other, { text: "Extra" })).status, 429);
    for (let i = 0; i < 12; i++) {
      assert.equal((await post("chats/" + otherId, me, { text: "Reply " + i })).status, 201);
    }
    const latest = await read(path, other);
    assert.equal(latest.more, true);
    assert.equal(latest.data.length, 40);
    const older = await read(path + "?before=" + latest.data[0].id, other);
    assert.equal(older.more, false);
    assert.deepEqual(older.data.map(m => m.text), ["Hi", "Note 0"]);
    assert.equal((await read("chats/" + mentorId, me)).data.length, 2);
  });

  async function duringScan(action, status) {
    const started = Promise.withResolvers();
    const release = Promise.withResolvers();
    setScanner(async () => {
      started.resolve();
      return release.promise;
    });
    const pending = upload(id, mentor, "Example resource");
    await Promise.race([started.promise, pending.then(res => assert.fail("Early response " + res.status))]);
    try {
      await action();
    } finally {
      release.resolve(true);
    }
    assert.equal((await pending).status, status);
    assert.equal(await Message.countDocuments({ sender: mentorId, format: { $exists: true } }), 0);
  }

  await t.test("a block during file scanning prevents delivery", async () => {
    const path = "chats/" + mentorId + "/block";
    await duringScan(async () => {
      assert.equal((await post(path, me, { blocked: true })).status, 204);
    }, 404);
    assert.equal((await post(path, me, { blocked: false })).status, 204);
  });

  await t.test("suspended alumni lose access even after signing in again, renewal requires degree check", async () => {
    const path = "reviews/" + mentorId;
    await duringScan(async () => {
      assert.equal((await post(path, reviewer, { revision: 0, action: "suspend" })).status, 204);
    }, 401);
    assert.equal((await get("chats", mentor)).status, 401);
    assert.equal((await get("chats", await signIn(graduate))).status, 403);
    assert.equal((await get("chats/" + mentorId, me)).status, 404);
    assert.equal((await post(path, reviewer, { revision: 1, action: "approve", checkedRoster: true })).status, 409);
    assert.equal((await post(path, reviewer, { revision: 1, action: "approve", checkedDegree: true })).status, 204);
  });
};
