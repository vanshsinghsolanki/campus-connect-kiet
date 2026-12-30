"use strict";

async function api(path, body) {
  const upload = body instanceof File;
  const response = await fetch("/api/v1/" + path, body ? {
    method: "POST",
    headers: { "Content-Type": upload ? "application/octet-stream" : "application/json", "X-Campus-Request": "1" },
    body: upload ? body : JSON.stringify(body)
  } : {});
  if (response.status === 204) return;
  if (response.status === 401) {
    location.replace("/");
    throw new Error("Please sign in again.");
  }
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error?.message || "Please try again."), { status: response.status });
  return data;
}

// Only present on the Node site. Never import preview identities or browser-saved data.
(function () {
  const page = document.body.dataset.page;
  const practice = document.body.dataset.mode === "practice";
  const session = JSON.parse(decodeURIComponent(document.body.dataset.account));
  document.body.removeAttribute("data-account");
  CC.session = session;
  const student = session?.role === "student" && session.status === "approved";
  const mentor = session?.role === "alumni" && session.status === "approved";
  const staff = session?.role === "reviewer";
  const account = session && { ...session, name: session.name || "Reviewer" };
  const memory = new Map();
  CC.store = {
    get: (key, fallback) => memory.has(key) ? memory.get(key) : fallback,
    set: (key, value) => { memory.set(key, value); return value; },
    remove: key => memory.delete(key)
  };
  CC.auth = {
    current: () => account, user: () => account, isLoggedIn: () => !!account,
    async logout() {
      try {
        await api("logout", {});
        channel?.postMessage("logout");
        clearPage();
      } catch (error) {
        CC.ui.toast(error.message, { type: "error" });
      }
    }
  };
  CC.college = {
    student, mentor, staff, practice,
    accountHref: staff ? "admin.html" : student || mentor ? "my-profile.html" : "login.html",
    accountLabel: staff ? "Member verification" : student || mentor ? "My Profile" : "Access status",
    canVisit: href => student || (mentor && ["messages.html", "my-profile.html"].includes(href)),
    api
  };
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("campus-session") : null;
  function clearPage() {
    document.body.replaceChildren();
    location.replace("/");
  }
  window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  if (session) {
    if (channel) channel.onmessage = clearPage;
    const deadline = Date.now() + session.remainingMs;
    setTimeout(clearPage, session.remainingMs + 100);
    document.addEventListener("visibilitychange", () => {
      if (Date.now() >= deadline) clearPage();
    });
  }

  // Keep sample catalogue authors separate from the authenticated directory.
  CC.api.profiles.peek = () => null;
  if (page === "campus-hub") {
    let request;
    CC.api.profiles.list = () => request ||= loadMembers();
    async function loadMembers() {
      const rows = [];
      let current = 0;
      let pages;
      do {
        const result = await api("profiles?hub=1&limit=50&page=" + (++current));
        rows.push(...result.data);
        pages = result.pagination.totalPages;
      } while (current < pages);
      return rows.map(row => ({ ...row, openTo: [], connections: 0 }));
    }
  }

  if (page === "home") {
    if (account) {
      document.querySelectorAll('main a[href="login.html"]').forEach(link => {
        link.href = CC.college.accountHref;
        if (!link.children.length) link.textContent = CC.college.accountLabel;
      });
    }
    if (!student) document.querySelector(".workspace-section").hidden = true;
  }
})();
