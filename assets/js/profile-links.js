// One set of supported public profiles for the website and the API.
(function () {
  "use strict";
  const platforms = [
    ["linkedin", "LinkedIn", "linkedin.com/in/your-name"],
    ["github", "GitHub", "github.com/username"],
    ["leetcode", "LeetCode", "leetcode.com/u/username"],
    ["unstop", "Unstop", "unstop.com/u/username"],
    ["hackerrank", "HackerRank", "hackerrank.com/profile/username"],
    ["codechef", "CodeChef", "codechef.com/users/username"],
    ["codeforces", "Codeforces", "codeforces.com/profile/username"],
    ["gfg", "GeeksforGeeks", "geeksforgeeks.org/user/username"],
    ["kaggle", "Kaggle", "kaggle.com/username"],
    ["tableau", "Tableau Public", "public.tableau.com/app/profile/username"],
    ["medium", "Medium", "medium.com/@username"],
    ["behance", "Behance", "behance.net/username"],
    ["dribbble", "Dribbble", "dribbble.com/username"],
    ["scholar", "Google Scholar", "scholar.google.com/citations?user=YourID"]
  ].map(([key, label, path]) => ({ key, label, example: "https://" + path }));

  function clean(platform, raw) {
    if (typeof raw !== "string" || raw.length > 500) return null;
    const value = raw.trim();
    if (!value) return "";
    if (!/^https:\/\/[a-z0-9.-]+\//i.test(value) || /[\s\\]/.test(value)) return null;
    const template = new URL(platform.example);
    const url = new URL(value);
    if (url.hostname.replace(/^www\./, "") !== template.hostname) return null;
    const path = url.pathname.replace(/\/$/, "");
    if (platform.key === "scholar") {
      const id = url.searchParams.get("user");
      return path === "/citations" && id && /^[\w-]{3,40}$/.test(id) ? template.origin + path + "?user=" + id : null;
    }
    const prefix = template.pathname.replace(/[\w-]+$/, "");
    const name = path.slice(prefix.length);
    if (!path.startsWith(prefix) || !/^[a-z0-9_-][a-z0-9_.-]{0,99}$/i.test(name) || /\d{9}/.test(name)) return null;
    // Strip tracking parameters and fragments. Preserve the profile handle's case.
    return template.origin + path + (["leetcode", "gfg"].includes(platform.key) ? "/" : "");
  }

  function normalize(input, strict = true) {
    const result = {};
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      if (strict) throw new Error("Provide a set of profile links.");
      return result;
    }
    for (const key of Object.keys(input)) {
      const platform = platforms.find(p => p.key === key);
      if (!platform) {
        if (strict) throw new Error("Choose a supported profile platform.");
        continue;
      }
      let url;
      try { url = clean(platform, input[key]); } catch { url = null; }
      if (url === null && strict) throw new Error("Check your " + platform.label + " URL. Example: " + platform.example);
      if (url) result[key] = url;
    }
    return result;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { platforms, normalize };
    return;
  }

  // Only create inputs for selected sites. Empty values are removed on save.
  function editor(root, saved) {
    const links = normalize(saved, false);
    const select = document.createElement("select");
    select.className = "input";
    select.setAttribute("aria-label", "Add a professional profile");
    select.add(new Option("+ Add a profile link", ""));
    const fields = document.createElement("div");
    fields.className = "professional-fields";
    root.replaceChildren(fields, select);
    for (const { key, label } of platforms) select.add(new Option(label, key));
    function add(key) {
      const platform = platforms.find(p => p.key === key);
      const option = Array.from(select.options).find(o => o.value === key);
      option.disabled = true;
      const row = document.createElement("div");
      const label = document.createElement("label");
      label.textContent = platform.label;
      const input = document.createElement("input");
      input.name = "link-" + key;
      input.className = "input";
      input.maxLength = 500;
      input.type = "url";
      input.placeholder = platform.example;
      input.value = links[key] || "";
      label.append(input);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn btn--outline btn--sm quiet";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + platform.label);
      remove.onclick = () => {
        row.remove();
        delete links[key];
        option.disabled = false;
        select.focus();
      };
      row.append(label, remove);
      fields.append(row);
      return input;
    }
    Object.keys(links).forEach(add);
    select.onchange = () => {
      if (select.value) add(select.value).focus();
      select.value = "";
    };
    return () => normalize(Object.fromEntries(Array.from(fields.querySelectorAll("input"),
      input => [input.name.slice(5), input.value])));
  }

  function badges(saved) {
    const links = normalize(saved, false);
    const group = document.createElement("div");
    group.className = "btn-row professional-links";
    for (const { key, label } of platforms) {
      if (!links[key]) continue;
      const anchor = document.createElement("a");
      anchor.className = "btn btn--outline btn--sm";
      anchor.href = links[key];
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = label;
      anchor.setAttribute("aria-label", label + " (opens in a new tab)");
      group.append(anchor);
    }
    return group.childElementCount ? group.outerHTML : "";
  }
  window.ProfileLinks = { editor, badges };
})();
