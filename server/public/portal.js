"use strict";

const byId = id => document.getElementById(id);
const field = name => byId("profile").elements.namedItem(name);
const session = CC.session;
const mentor = session?.role === "alumni";
let readLinks;
let page = 1;
let sequence = 0;

async function attempt(action) {
  byId("error").hidden = true;
  try {
    await action();
  } catch (error) {
    byId("error").textContent = error.message;
    byId("error").hidden = false;
    byId("error").scrollIntoView({ block: "nearest" });
  } finally {
    byId("loading").hidden = true;
  }
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function showProfile(row, card) {
  if (!row) return;
  const label = element("span", [row.department, row.batch, mentor || row.role === "alumni" ? "Alumni mentor" : "Student"].join(" · "));
  label.className = "badge badge--primary";
  card.append(label, element("p", row.headline));
  if (row.skills.length) {
    card.append(element("h3", "Skills"));
    card.insertAdjacentHTML("beforeend", CC.ui.chips(row.skills));
  }
  if (row.guidance) card.append(element("h3", "Guidance for students"), element("p", row.guidance));
  const links = ProfileLinks.badges(row.links);
  if (links) {
    card.append(element("h3", "Professional profiles"));
    card.insertAdjacentHTML("beforeend", links);
  }
}

async function viewMember(id) {
  if (!id || !/^[a-zA-Z0-9_-]{1,40}$/.test(id)) throw new Error("Select a profile in Campus Hub.");
  const { data } = await api("profiles/" + id);
  const card = byId("member");
  const back = element("a", "← Campus Hub");
  back.href = "/campus-hub.html";
  card.append(back, element("h1", data.name));
  showProfile(data, card);
  const actions = element("div", "");
  actions.className = "actions";
  const own = data.id === session.profileId;
  const link = element("a", own ? "Edit my profile" : "Message");
  link.className = "btn btn--primary";
  link.href = own ? "/my-profile.html" : "/messages.html?to=" + encodeURIComponent(data.id);
  actions.append(link);
  if (!own) {
    const block = element("button", "Block");
    block.className = "quiet";
    block.onclick = () => attempt(async () => {
      if (!confirm("Block " + data.name + "? You can unblock them in Messages.")) return;
      await api("chats/" + data.id + "/block", { blocked: true });
      location.replace("/campus-hub.html");
    });
    actions.append(block);
  }
  card.append(actions);
  card.hidden = false;
}

function reviewCard(row, card) {
  const graduate = row.kind === "alumni" || row.inviteId;
  if (graduate) card.append(element("p", "Alumni · " + row.course + " · " + row.year));
  card.append(element("p", row.email));
  const expired = row.status === "approved" && Date.parse(row.validUntil) <= Date.now();
  const date = value => new Date(value).toLocaleDateString("en-IN");
  if (row.inviteId) {
    const revoke = element("button", "Revoke invitation");
    revoke.className = "danger";
    revoke.onclick = () => attempt(async () => {
      if (!confirm("Revoke invitation for " + row.email + "?")) return;
      await api("alumni-invites/" + row.inviteId + "/revoke", {});
      dismissCode();
      await list(1);
    });
    card.append(element("p", "Expires " + new Date(row.expiresAt).toLocaleString("en-IN")), revoke);
    return;
  }
  card.append(element("p", row.validUntil ? (expired ? "Expired " : "Approved until ") + date(row.validUntil)
    : "Requested " + date(row.createdAt)));
  const actions = element("div", "");
  actions.className = "actions";
  const choices = row.status === "pending" ? ["approve", "reject"] :
    row.status !== "approved" ? ["approve"] : expired ? ["renew", "suspend"] : ["suspend"];
  for (const action of choices) {
    const approving = ["approve", "renew"].includes(action);
    const button = element("button", action[0].toUpperCase() + action.slice(1));
    if (!approving) button.className = "danger";
    button.onclick = () => attempt(async () => {
      const check = graduate ? "I verified this graduate’s identity and degree." : "I checked current enrollment in the official roster.";
      const prompt = approving ? check + " Grant 120 days of access to "
        : button.textContent + " access for ";
      if (!confirm(prompt + row.email + "?")) return;
      await api("reviews/" + row.profileId, { action, revision: row.revision, [graduate ? "checkedDegree" : "checkedRoster"]: approving });
      await list(1);
    });
    actions.append(button);
  }
  card.append(actions);
}

async function list(nextPage) {
  const request = ++sequence;
  const params = new URLSearchParams({ page: nextPage });
  const invites = byId("queue").value === "invitations";
  if (!invites) params.set("status", byId("queue").value);
  byId("cards").replaceChildren();
  byId("count").textContent = "Loading…";
  byId("pages").hidden = true;
  let result;
  try {
    result = await api((invites ? "alumni-invites?" : "reviews?") + params);
  } catch (error) {
    if (request === sequence) byId("count").textContent = "Could not load results. Please retry.";
    throw error;
  }
  if (request !== sequence) return;
  page = nextPage;
  for (const row of result.data) {
    const card = element("article", "");
    card.className = "panel";
    card.append(element("h2", row.name));
    reviewCard(row, card);
    byId("cards").append(card);
  }
  byId("count").textContent = result.data.length ? "Page " + page + " · " + result.data.length + " shown"
    : "No entries in this queue.";
  byId("previous").disabled = page === 1;
  byId("next").disabled = !result.more;
  byId("pages").hidden = byId("previous").disabled && byId("next").disabled;
}

async function loadProfile() {
  const { data } = await api("me/profile");
  byId("visibility").textContent = "My directory listing · " + (data?.published ? "Published" : "Hidden");
  byId("hide").hidden = !data?.published;
  readLinks = ProfileLinks.editor(byId("profile-links"), data?.links);
  byId("published-preview").replaceChildren();
  showProfile(data, byId("published-preview"));
  byId("publish").textContent = data?.published ? "Save changes" : "Publish to students";
  if (data) {
    field("headline").value = data.headline;
    if (mentor) field("guidance").value = data.guidance || "";
    field("skills").value = data.skills.join(", ");
  }
}

async function updateProfile(values, message) {
  const form = byId("profile");
  if (form.inert) return;
  form.inert = true;
  byId("profile-status").textContent = "";
  try {
    await api("me/profile", values);
    await loadProfile();
    byId("profile-status").textContent = message;
  } finally {
    form.inert = false;
  }
}

byId("profile").onsubmit = event => {
  event.preventDefault();
  byId("profile-status").textContent = "";
  attempt(() => updateProfile({
    published: true,
    ...(mentor ? { guidance: field("guidance").value.trim() } : {}),
    headline: field("headline").value.trim(),
    links: readLinks(),
    skills: field("skills").value.split(",").map(s => s.trim()).filter(Boolean)
  }, "Profile saved and visible in Campus Hub."));
};
byId("hide").onclick = () => attempt(() => updateProfile({ published: false }, "Listing hidden."));

function dismissCode() {
  byId("invite-code").textContent = "";
  byId("invitation").hidden = true;
  byId("invite").hidden = false;
}
byId("dismiss-code").onclick = dismissCode;
byId("invite").elements.year.max = new Date().getUTCFullYear();
byId("invite").onsubmit = event => {
  event.preventDefault();
  const form = event.target;
  const fields = form.elements;
  attempt(async () => {
    const { code } = await api("alumni-invites", {
      name: fields.graduate.value, email: fields.email.value, course: fields.course.value,
      year: fields.year.valueAsNumber, checkedDegree: fields.degree.checked, checkedIdentity: fields.identity.checked
    });
    form.reset();
    form.hidden = true;
    byId("invite-code").textContent = code;
    byId("invitation").hidden = false;
    if (byId("queue").value === "invitations") await list(1);
  });
};
byId("queue").onchange = () => attempt(() => list(1));
byId("previous").onclick = () => attempt(() => list(page - 1));
byId("next").onclick = () => attempt(() => list(page + 1));
attempt(async () => {
  const { provider, alumni } = await api("provider");

  if (!session) {
    byId("login").hidden = false;
    if (provider) {
      byId("signin").textContent = "Sign in with Google";
      byId("signin").disabled = false;
    } else byId("setup").hidden = false;
    byId("alumni-login").hidden = !alumni;
    if (location.search.includes("error=alumni")) {
      byId("alumni-login").open = true;
      throw new Error("Check the invited Gmail account and code. Returning mentors should leave the code blank.");
    }
    if (location.search.includes("error=signin")) throw new Error("Sign-in failed. Select your KIET-issued @kiet.edu Google account. If this continues, contact college IT.");
    return;
  }
  if (session.role === "reviewer") {
    byId("review").hidden = byId("listing").hidden = false;
    byId("invite-panel").hidden = byId("open-invites").hidden = !alumni;
    return list(1);
  }
  if (session.status !== "approved") {
    byId("waiting").hidden = false;
    byId("status").textContent = session.status === "pending" ? "Waiting for college approval" : "Access " + session.status;
    byId("explain").textContent = session.status === "pending" ?
      "College staff will check your enrollment. Sign in again after approval." :
      "Please contact college staff to review your enrollment.";
    return;
  }
  const params = new URLSearchParams(location.search);
  const screen = document.body.dataset.page;
  if (screen === "messages") {
    const id = params.get("to");
    if (id && !/^[a-f0-9-]{36}$/.test(id)) throw new Error("Select a member in Campus Hub.");
    return createMessenger(mentor).open(id || null);
  }
  if (screen === "profile") return viewMember(params.get("id"));
  byId("hub-title").textContent = session.name;
  if (mentor) {
    byId("origin-info").textContent = "Your course and year come from KIET records. Publish your guidance so students can message you directly.";
    byId("advice").hidden = false;
    field("guidance").required = true;
  }
  byId("greeting").textContent = "Access until " + new Date(session.validUntil).toLocaleDateString("en-IN");
  await loadProfile();
  byId("student").hidden = false;
});
