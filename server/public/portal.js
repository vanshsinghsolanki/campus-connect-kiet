"use strict";

const byId = id => document.getElementById(id);
const field = name => byId("profile").elements.namedItem(name);
let reviewer = false;
let page = 1;
let query = "";
let sequence = 0;

async function api(path, body) {
  const response = await fetch("/api/v1/" + path, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Campus-Request": "1" },
    body: JSON.stringify(body)
  } : {});
  if (response.status === 204) return;
  if (response.status === 401) {
    if (path === "session") return null;
    location.replace("/");
    throw new Error("Please sign in again.");
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Please try again.");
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

function reviewCard(row, card) {
  card.append(element("p", row.email));
  const expired = row.status === "approved" && Date.parse(row.validUntil) <= Date.now();
  const date = value => new Date(value).toLocaleDateString("en-IN");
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
      const prompt = approving ? "I checked current enrollment in the official roster. Grant 120 days of access to "
        : button.textContent + " access for ";
      if (!confirm(prompt + row.email + "?")) return;
      await api("reviews/" + row.profileId, { action, revision: row.revision, checkedRoster: approving });
      await list(1);
    });
    actions.append(button);
  }
  card.append(actions);
}

async function list(nextPage) {
  const request = ++sequence;
  const params = new URLSearchParams({ page: nextPage });
  params.set(reviewer ? "status" : "q", reviewer ? byId("queue").value : query);
  byId("cards").replaceChildren();
  byId("count").textContent = "Loading…";
  byId("pages").hidden = true;
  let result;
  try {
    result = await api((reviewer ? "reviews?" : "profiles?") + params);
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
    else card.append(element("p", row.department + " · " + row.batch), element("p", row.headline),
      element("p", row.skills.join(" · ")));
    byId("cards").append(card);
  }
  byId("count").textContent = result.data.length ? "Page " + page + " · " + result.data.length + " shown"
    : reviewer ? "No students in this queue." : "No published profiles found.";
  byId("previous").disabled = page === 1;
  byId("next").disabled = reviewer ? !result.more : page >= result.pagination.totalPages;
  byId("pages").hidden = byId("previous").disabled && byId("next").disabled;
}

async function loadProfile() {
  const { data } = await api("me/profile");
  byId("visibility").textContent = "My directory listing · " + (data?.published ? "Published" : "Hidden");
  byId("hide").hidden = !data?.published;
  if (data) {
    for (const name of ["headline"]) field(name).value = data[name];
    field("skills").value = data.skills.join(", ");
  }
}

byId("profile").onsubmit = event => {
  event.preventDefault();
  attempt(async () => {
    await api("me/profile", {
      published: true,
      headline: field("headline").value.trim(),
      skills: field("skills").value.split(",").map(s => s.trim()).filter(Boolean)
    });
    await loadProfile();
    await list(1);
  });
};
byId("hide").onclick = () => attempt(async () => {
  await api("me/profile", { published: false });
  await loadProfile();
  await list(1);
});
byId("search").onsubmit = event => {
  event.preventDefault();
  query = event.target.elements.q.value.trim();
  attempt(() => list(1));
};
byId("queue").onchange = () => attempt(() => list(1));
byId("previous").onclick = () => attempt(() => list(page - 1));
byId("next").onclick = () => attempt(() => list(page + 1));
byId("logout").onclick = () => attempt(async () => {
  await api("logout", {});
  location.replace("/");
});
window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });

attempt(async () => {
  const { provider } = await api("provider");
  const session = provider && await api("session");
  if (!session) {
    byId("login").hidden = false;
    if (provider) {
      byId("signin").textContent = "Sign in with Google";
      byId("signin").disabled = false;
    } else byId("setup").hidden = false;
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
  if (!reviewer) {
    byId("greeting").textContent = "Welcome, " + session.name + ". Your access lasts until " +
      new Date(session.validUntil).toLocaleDateString("en-IN") + ".";
    await loadProfile();
  }
  byId("listing").hidden = false;
  await list(1);
});
