"use strict";

// One student or mentor session. Keep private drafts and files out of browser storage.
function createMessenger(mentor, showDirectory) {
  const inbox = byId("inbox");
  const composer = byId("composer");
  const input = composer.querySelector("textarea");
  const file = byId("file");
  const history = byId("history");
  const bubbles = byId("bubbles");
  const status = byId("chat-status");
  let peer = null;
  let view = 0;
  let sending = false;
  let lastList = "";
  let firstId = null;
  let latestId = null;

  function select(id) {
    ++view;
    peer = id;
    firstId = latestId = null;
    bubbles.replaceChildren();
    byId("thread").hidden = true;
    byId("welcome-chat").hidden = !!peer;
    inbox.classList.toggle("in-chat", !!peer);
    byId("chat-name").textContent = "";
    byId("older").hidden = true;
    status.textContent = "";
    composer.reset();
    updateAttachment();
    lastList = "";
  }

  function updateAttachment() {
    const selected = file.files[0];
    input.disabled = !!selected || sending;
    byId("send").disabled = sending || (!selected && !input.value.trim());
    byId("attach").textContent = selected ? "Remove file" : "Attach file";
    byId("attachment-info").textContent = selected ? selected.name + " · " + size(selected.size) :
      byId("attach").hidden ? "File sharing is currently off." : file.dataset.hint || "JPEG, PNG, MP4 or PDF up to 8 MiB · Text files up to 256 KiB";
  }

  function size(bytes) {
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MiB" : Math.ceil(bytes / 1024) + " KiB";
  }

  async function contacts() {
    const current = view;
    const { data } = await api("chats");
    const key = JSON.stringify(data);
    if (current !== view || lastList === key) return;
    lastList = key;
    const list = byId("contacts");
    const blocked = byId("blocked");
    list.replaceChildren();
    blocked.replaceChildren();
    for (const row of data) {
      if (row.blocked) {
        const button = element("button", "Unblock " + row.name);
        button.className = "quiet";
        button.onclick = () => attempt(() => block(row.id, row.name, false));
        blocked.append(button);
      } else {
        const button = element("button", row.name);
        button.append(element("small", row.role === "alumni" ? "Alumni mentor" : "Student"));
        button.classList.toggle("selected", row.id === peer);
        button.onclick = () => attempt(() => open(row.id));
        list.append(button);
      }
    }
    byId("blocked-panel").hidden = !blocked.childElementCount;
    if (!list.childElementCount) list.append(element("p", "No conversations yet."));
  }

  function bubble(row) {
    const item = element("div", row.text || "");
    item.className = row.mine ? "bubble mine" : "bubble";
    item.dataset.id = row.id;
    item.dataset.sent = Date.parse(row.sentAt);
    if (row.format) {
      const link = element("a", "Download " + row.format.toUpperCase() + " · " + size(row.size));
      link.href = "/api/v1/chats/" + peer + "/files/" + row.id;
      link.download = "";
      item.append(link);
    }
    const stamp = new Date(row.sentAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    item.append(element("small", (row.mine ? "You" : byId("chat-name").textContent) + " · " + stamp));
    return item;
  }

  async function messages(older = false) {
    if (!peer) return;
    const current = view;
    const cursor = older ? firstId : latestId;
    let result;
    try {
      result = await api("chats/" + peer + (older ? "?before=" + cursor : ""));
    } catch (error) {
      if (current !== view) return;
      if ([403, 404].includes(error.status)) {
        select(null);
        await contacts();
      }
      throw error;
    }
    if (current !== view || cursor !== (older ? firstId : latestId)) return;
    byId("chat-name").textContent = result.peer.name;
    byId("thread").hidden = false;
    byId("attach").hidden = !result.attachments;
    updateAttachment();
    const rows = result.data;
    const height = history.scrollHeight;
    const nearBottom = height - history.scrollTop - history.clientHeight < 72;
    if (older) {
      bubbles.prepend(...rows.map(bubble));
      history.scrollTop += history.scrollHeight - height;
    } else {
      const last = rows.findIndex(row => row.id === latestId);
      if (last < 0) bubbles.replaceChildren();
      bubbles.append(...rows.slice(last + 1).map(bubble));
      while (bubbles.firstChild && +bubbles.firstChild.dataset.sent <= Date.now() - 30 * 86400000) {
        bubbles.firstChild.remove();
      }
      latestId = rows.at(-1)?.id;
      if (nearBottom || last < 0) history.scrollTop = history.scrollHeight;
    }
    if (older || !firstId || rows[0]?.id === bubbles.firstChild?.dataset.id) {
      byId("older").hidden = !result.more;
    }
    firstId = bubbles.firstChild?.dataset.id;
  }

  async function open(id) {
    if (!inbox.hidden && id && peer === id) return;
    select(id);
    byId("student").hidden = byId("listing").hidden = true;
    byId("open-inbox").setAttribute("aria-pressed", "true");
    byId("open-hub").setAttribute("aria-pressed", "false");
    inbox.hidden = false;
    byId("member-nav").scrollIntoView({ block: "nearest" });
    try {
      await Promise.all([contacts(), messages()]);
    } catch (error) {
      if (peer === id && byId("thread").hidden) select(null);
      throw error;
    }
    if (id && peer === id) {
      byId("thread").scrollIntoView({ block: "nearest" });
      input.focus({ preventScroll: true });
    }
  }

  async function block(id, name, blocked) {
    if (blocked && !confirm("Block " + name + "? Neither of you can open this chat or send messages until unblocked.")) return;
    await api("chats/" + id + "/block", { blocked });
    if (peer === id) select(null);
    if (inbox.hidden) {
      await showDirectory();
      byId("count").textContent += " · " + name + " blocked. Manage in Messages.";
    } else await contacts();
    status.textContent = name + (blocked ? " blocked." : " unblocked.");
  }

  if (mentor) byId("chat-hint").textContent = "Students can message you from your published mentor listing. Reply here.";
  byId("open-inbox").onclick = () => attempt(() => open(null));
  byId("back-to-list").onclick = () => attempt(() => open(null));
  byId("open-hub").onclick = () => attempt(async () => {
    select(null);
    inbox.hidden = true;
    byId("open-inbox").setAttribute("aria-pressed", "false");
    byId("open-hub").setAttribute("aria-pressed", "true");
    byId("student").hidden = false;
    byId("listing").hidden = mentor;
    if (!mentor) await showDirectory();
  });
  byId("older").onclick = () => attempt(() => messages(true));
  byId("block").onclick = () => attempt(() => block(peer, byId("chat-name").textContent, true));
  byId("attach").onclick = () => {
    if (file.files.length) {
      file.value = "";
      updateAttachment();
    } else file.click();
  };
  file.onchange = () => {
    const chosen = file.files[0];
    if (chosen && (!chosen.size || chosen.size > 8388608)) {
      file.value = "";
      status.textContent = "Choose a non-empty file up to 8 MiB.";
    } else status.textContent = "";
    updateAttachment();
  };
  input.oninput = updateAttachment;
  input.onkeydown = event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      composer.requestSubmit();
    }
  };
  composer.onsubmit = event => {
    event.preventDefault();
    const attachment = file.files[0];
    const text = input.value.trim();
    if (!peer || sending || (!attachment && !text)) return;
    attempt(async () => {
      const current = view;
      sending = true;
      byId("attach").disabled = true;
      updateAttachment();
      status.textContent = attachment ? "Checking file…" : "";
      try {
        await api("chats/" + peer + (attachment ? "/files" : ""), attachment || { text });
        if (current !== view) return;
        if (attachment) file.value = "";
        else input.value = "";
        await Promise.all([messages(), contacts()]);
        if (current === view) history.scrollTop = history.scrollHeight;
      } finally {
        sending = false;
        byId("attach").disabled = false;
        updateAttachment();
        if (current === view) {
          status.textContent = "";
          if (!input.disabled) input.focus({ preventScroll: true });
        }
      }
    });
  };

  let refreshing = false;
  async function refresh() {
    if (refreshing || document.hidden || inbox.hidden || sending) return;
    refreshing = true;
    try {
      await Promise.all([contacts(), messages()]);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      refreshing = false;
    }
  }
  setInterval(refresh, 10000);
  document.addEventListener("visibilitychange", refresh);
  return { open, block };
}
