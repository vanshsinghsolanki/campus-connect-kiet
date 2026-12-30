"use strict";

const byId = id => document.getElementById(id);
const field = name => byId("profile").elements.namedItem(name);
let reviewer = false;
let mentor = false;
let myId;
let messenger;
let page = 1;
let query = "";
let sequence = 0;

async function api(path, body) {
  const upload = body instanceof File;
  const response = await fetch("/api/v1/" + path, body ? {
    method: "POST",
    headers: { "Content-Type": upload ? "application/octet-stream" : "application/json", "X-Campus-Request": "1" },
    body: upload ? body : JSON.stringify(body)
  } : {});
  if (response.status === 204) return;
  if (response.status === 401) {
    if (path === "session") return null;
    location.replace("/");
    throw new Error("Please sign in again.");
  }
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error?.message || "Please try again."), { status: response.status });
  return data;
}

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

function memberCard(row, card) {
  if (row.role === "alumni") {
    const label = element("span", "Degree verified · Alumni mentor");
    label.className = "verified";
    card.append(label);
  }
  card.append(element("p", row.department + " · " + row.batch), element("p", row.headline),
    element("p", row.skills.join(" · ")));
  if (row.guidance) card.append(element("p", row.guidance));
  if (row.id === myId) return;
  const actions = element("div", "");
  actions.className = "actions";
  const message = element("button", "Message");
  message.onclick = () => attempt(() => messenger.open(row.id));
  const block = element("button", "Block");
  block.className = "quiet";
  block.onclick = () => attempt(() => messenger.block(row.id, row.name, true));
  actions.append(message, block);
  card.append(actions);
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
  const invites = reviewer && byId("queue").value === "invitations";
  if (!invites) params.set(reviewer ? "status" : "q", reviewer ? byId("queue").value : query);
  if (!reviewer && byId("mentors-only").checked) params.set("role", "alumni");
  byId("cards").replaceChildren();
  byId("count").textContent = "Loading…";
  byId("pages").hidden = true;
  let result;
  try {
    result = await api((invites ? "alumni-invites?" : reviewer ? "reviews?" : "profiles?") + params);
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
    if (reviewer) reviewCard(row, card);
    else memberCard(row, card);
    byId("cards").append(card);
  }
  byId("count").textContent = result.data.length ? "Page " + page + " · " + result.data.length + " shown"
    : reviewer ? "No entries in this queue." : "No published profiles found.";
  byId("previous").disabled = page === 1;
  byId("next").disabled = reviewer ? !result.more : page >= result.pagination.totalPages;
  byId("pages").hidden = byId("previous").disabled && byId("next").disabled;
}

async function loadProfile() {
  const { data } = await api("me/profile");
  byId("visibility").textContent = "My directory listing · " + (data?.published ? "Published" : "Hidden");
  byId("hide").hidden = !data?.published;
  if (data) {
    field("headline").value = data.headline;
    if (mentor) field("guidance").value = data.guidance || "";
    field("skills").value = data.skills.join(", ");
  }
}

byId("profile").onsubmit = event => {
  event.preventDefault();
  attempt(async () => {
    await api("me/profile", {
      published: true,
      ...(mentor ? { guidance: field("guidance").value.trim() } : {}),
      headline: field("headline").value.trim(),
      skills: field("skills").value.split(",").map(s => s.trim()).filter(Boolean)
    });
    await loadProfile();
    if (!mentor) await list(1);
  });
};
byId("hide").onclick = () => attempt(async () => {
  await api("me/profile", { published: false });
  await loadProfile();
  if (!mentor) await list(1);
});
byId("search").onsubmit = event => {
  event.preventDefault();
  query = event.target.elements.q.value.trim();
  attempt(() => list(1));
};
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
byId("mentors-only").onchange = () => attempt(() => list(1));
byId("queue").onchange = () => attempt(() => list(1));
byId("previous").onclick = () => attempt(() => list(page - 1));
byId("next").onclick = () => attempt(() => list(page + 1));
byId("logout").onclick = () => attempt(async () => {
  await api("logout", {});
  location.replace("/");
});
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });

attempt(async () => {
  const { provider, alumni } = await api("provider");
  const session = provider && await api("session");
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
  // Clear sensitive views on shared devices even if the user stops interacting.
  const deadline = Date.now() + session.remainingMs;
  const expire = () => {
    if (Date.now() >= deadline) {
      document.querySelector("main").replaceChildren();
      location.replace("/");
    }
  };
  setTimeout(expire, Math.max(0, deadline - Date.now()) + 100);
  document.addEventListener("visibilitychange", expire);
  byId("logout").hidden = false;
  reviewer = session.role === "reviewer";
  if (!reviewer && session.status !== "approved") {
    byId("waiting").hidden = false;
    byId("status").textContent = session.status === "pending" ? "Waiting for college approval" : "Access " + session.status;
    byId("explain").textContent = session.status === "pending" ?
      "College staff will check your enrollment. Sign in again after approval." :
      "Please contact college staff to review your enrollment.";
    return;
  }
  byId(reviewer ? "review" : "student").hidden = false;
  if (reviewer) {
    byId("invite-panel").hidden = byId("open-invites").hidden = !alumni;
  } else {
    mentor = session.role === "alumni";
    myId = session.profileId;
    messenger = createMessenger(mentor, () => list(1));
    byId("member-nav").hidden = false;
    byId("mentor-filter").hidden = mentor || !alumni;
    byId("search").hidden = mentor;
    if (mentor) {
      byId("hub-title").textContent = "Your mentor profile";
      byId("origin-info").textContent = "Your course and year come from KIET records. Publish your guidance so students can message you directly.";
      byId("advice").hidden = false;
      field("guidance").required = true;
      byId("visibility").parentElement.open = true;
    }
    byId("greeting").textContent = "Welcome, " + session.name + ". Your access lasts until " +
      new Date(session.validUntil).toLocaleDateString("en-IN") + ".";
    await loadProfile();
  }
  if (mentor) return;
  byId("listing").hidden = false;
  await list(1);
});
