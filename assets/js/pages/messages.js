/* Campus Messages — frontend-only demonstration. No network delivery or real users. */
CC.page("messages", function () {
  "use strict";
  var $=CC.utils.$, esc=CC.utils.escapeHtml;
  var KEY="cc:messages:frontend-demo:v1";
  var samples=[
    {id:"demo-a",name:"Aarav Sharma",role:"Senior · B.Tech CSE · Batch 2025",type:"Mentorship",about:"Interested in software engineering, open-source and helping juniors navigate internships.",skills:["JavaScript","GitHub","Career guidance"],unread:2,messages:[{from:"them",text:"Hey! Welcome to Campus Connect. What are you currently learning?",time:"10:24 AM"},{from:"me",text:"Hi Aarav, I'm exploring web development and GitHub. Could you suggest how to build a strong project portfolio?",time:"10:31 AM"},{from:"them",text:"Absolutely. Start with one useful project, document your decisions and keep your GitHub README clear.",time:"10:35 AM"}]},
    {id:"demo-b",name:"Ananya Verma",role:"Alumni · Software Engineer",type:"Mentorship",about:"Fictional alumni profile for demonstrating professional networking conversations.",skills:["Python","Backend","Interview preparation"],unread:0,messages:[{from:"them",text:"Happy to share a few resources for preparing your first technical interview.",time:"Yesterday"}]},
    {id:"demo-c",name:"Rohan Gupta",role:"Batchmate · MCA · Batch 2028",type:"Batchmate",about:"Fictional batchmate profile. Interested in hackathons and collaborative learning.",skills:["Java","Problem solving","Hackathons"],unread:1,messages:[{from:"them",text:"Are you joining the weekend project brainstorming session?",time:"Yesterday"}]},
    {id:"demo-d",name:"Meera Singh",role:"Senior · MCA · Batch 2027",type:"Mentorship",about:"Fictional senior profile for the Campus Messages UI prototype.",skills:["Cloud","AI fundamentals","Projects"],unread:0,messages:[{from:"me",text:"Thanks for sharing your semester roadmap!",time:"Mon"}]}
  ];
  function stored() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY) || "null");
      if (Array.isArray(data)) return data;
    } catch (_) { /* A browser can disable site storage. */ }
    return samples;
  }
  var conversations = stored();
  var selected = null, filter = "all";
  var shell = $("#messages-list").closest(".messages-shell");
  var input = $("#messages-input");
  var block = $("#messages-block");

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(conversations));
    } catch (_) {
      CC.ui.toast("This preview could not be saved in your browser.", { type: "error" });
    }
  }

  function initials(name) {
    return name.split(/\s+/).slice(0, 2).map(function (part) { return part[0]; }).join("").toUpperCase();
  }

  function latest(c) {
    if (c.blocked) return { text: "Blocked", time: "" };
    return c.messages[c.messages.length - 1] || { text: "No messages yet", time: "" };
  }

  function renderList() {
    var q = $("#messages-search").value.trim().toLowerCase();
    var list = conversations.filter(function (c) {
      return (!q || (c.name + " " + c.role + " " + latest(c).text).toLowerCase().includes(q)) &&
        (filter !== "unread" || c.unread > 0) && (filter !== "mentorship" || c.type === "Mentorship");
    });
    $("#messages-total").textContent = conversations.length + " conversations";
    $("#messages-list").innerHTML = list.length ? list.map(function (c) {
      var last = latest(c);
      return '<button type="button" class="messages-conversation ' + (selected === c ? "is-active" : "") +
        '" data-conversation="' + esc(c.id) + '"><span class="messages-avatar messages-avatar--small">' +
        esc(initials(c.name)) + '</span><span class="messages-conversation__copy"><span class="messages-conversation__row"><strong>' +
        esc(c.name) + '</strong><time>' + esc(last.time) + '</time></span><span class="messages-conversation__preview">' +
        esc((last.from === "me" ? "You: " : "") + last.text) + '</span>' +
        (c.unread ? '<span class="messages-unread">' + esc(String(c.unread)) + '</span>' : '') + '</span></button>';
    }).join("") : '<div class="messages-empty"><h3>No conversations found</h3><p>Try another search or filter.</p></div>';
  }

  function renderChat() {
    var c = selected;
    block.textContent = c.blocked ? "Unblock" : "Block";
    input.disabled = !!c.blocked;
    $("#messages-compose button").disabled = !!c.blocked;
    var thread = $("#messages-thread");
    thread.innerHTML = c.blocked ? '<div class="messages-day">Blocked · Unblock to reopen this demo chat</div>' :
      '<div class="messages-day">Conversation preview · Demo data</div>' + c.messages.map(function (m) {
        return '<div class="messages-bubble messages-bubble--' + (m.from === "me" ? "mine" : "theirs") + '">' +
          esc(m.text).replace(/\n/g, "<br>") + '<time>' + esc(m.time || "Just now") + '</time></div>';
      }).join("");
    thread.scrollTop = thread.scrollHeight;
    renderList();
    persist();
  }

  function openConversation(id) {
    var c = conversations.find(function (row) { return row.id === id; });
    if (!c) {
      var profile = CC.api.profiles.peek(id);
      if (!profile) return;
      c = {
        id: id, name: profile.name, role: profile.department + " · " + profile.batch,
        type: profile.role === "student" ? "Batchmate" : "Mentorship", about: profile.headline,
        skills: profile.skills, messages: [], unread: 0
      };
      conversations.unshift(c);
    }
    if (selected !== c) input.value = "";
    selected = c;
    c.unread = 0;
    $("#messages-empty").hidden = true;
    $("#messages-active").hidden = false;
    shell.classList.add("is-chat-open");
    $("#messages-person-avatar").textContent = initials(c.name);
    $("#messages-person-name").textContent = c.name;
    $("#messages-person-meta").textContent = c.role;
    $("#messages-profile").innerHTML = '<div class="messages-profile__card"><div class="messages-avatar">' +
      esc(initials(c.name)) + '</div><h3>' + esc(c.name) + '</h3><span>' + esc(c.role) + '</span><p>' +
      esc(c.about) + '</p><div>' + c.skills.map(function (skill) {
        return '<span class="messages-profile__tag">' + esc(skill) + '</span>';
      }).join("") + '</div><p><span class="badge badge--muted">FICTIONAL DEMO PROFILE</span></p></div>';
    renderChat();
    if (!c.blocked) input.focus();
  }

  $("#messages-search").addEventListener("input", renderList);
  $("#messages-list").onclick = function (event) {
    var button = event.target.closest("[data-conversation]");
    if (button) openConversation(button.dataset.conversation);
  };
  document.querySelectorAll("[data-filter]").forEach(function (button) {
    button.onclick = function () {
      filter = button.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(function (tab) {
        tab.classList.toggle("is-active", tab === button);
        tab.setAttribute("aria-selected", String(tab === button));
      });
      renderList();
    };
  });
  block.onclick = function () {
    if (!selected) return;
    selected.blocked = !selected.blocked;
    input.value = "";
    renderChat();
  };
  $("#messages-compose").onsubmit = function (event) {
    event.preventDefault();
    if (!selected || selected.blocked || !input.value.trim()) return;
    var saved = stored().find(function (c) { return c.id === selected.id; });
    if (saved && saved.blocked) { openConversationFromStorage(); return; }
    selected.messages.push({ from: "me", text: input.value.trim(), time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
    input.value = "";
    renderChat();
  };
  input.onkeydown = function (event) {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("#messages-compose").requestSubmit();
    }
  };
  function openConversationFromStorage() {
    conversations = stored();
    var updated = conversations.find(function (row) { return selected && row.id === selected.id; });
    if (!updated) { location.reload(); return; }
    selected = updated;
    if (updated.blocked) input.value = "";
    renderChat();
  }
  window.addEventListener("storage", function (event) {
    if (event.key !== KEY) return;
    if (selected) openConversationFromStorage();
    else { conversations = stored(); renderList(); }
  });
  $("#messages-new").onclick = $("#messages-empty-new").onclick = function () {
    location.href = "campus-hub.html#hub-discover";
  };
  $("#messages-back").onclick = function () { shell.classList.remove("is-chat-open"); };
  renderList();
  var target = new URLSearchParams(location.search).get("to");
  if (target) openConversation(target);
});
