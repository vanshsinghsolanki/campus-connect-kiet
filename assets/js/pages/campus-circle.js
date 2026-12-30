/** Campus Hub matching and project ideas. The static preview uses only fictional, browser-local data. */
CC.page(["campus-circle", "campus-hub"], function () {
  "use strict";
  var $ = CC.utils.$, esc = CC.utils.escapeHtml, data = window.CC_CIRCLE_DEMO || {profiles:[],ideas:[]};
  var connected = !!CC.college, current = null, owner;
  var STORAGE = "cc:circle:demo-profile:v1", IDEA_STORAGE = "cc:circle:demo-ideas:v1";
  var profiles = data.profiles.slice(), ideas = data.ideas.slice(), activeCategory = "";
  var grid = $("#circle-student-grid"), ideaGrid = $("#circle-idea-grid");
  function list(value) { return String(value || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0,20); }
  function unique(values) {
    var seen = Object.create(null);
    return (Array.isArray(values) ? values : []).reduce(function (out, value) {
      var label = String(value == null ? "" : value).trim(), key = label.toLowerCase();
      if (label && !seen[key]) { seen[key] = true; out.push(label); }
      return out;
    }, []);
  }
  function compareSets(left, right) {
    var a = unique(left), b = unique(right);
    var rightKeys = b.map(function (value) { return value.toLowerCase(); });
    var matches = a.filter(function (value) { return rightKeys.indexOf(value.toLowerCase()) !== -1; });
    var total = unique(a.concat(b)).length;
    return { matches: matches, count: matches.length, total: total, ratio: total ? matches.length / total : 0 };
  }
  function score(profile, mine) {
    if (!mine || !profile) return { score: 0, reasons: [] };
    var interests = compareSets(mine.interests, profile.interests);
    var skillForward = compareSets(mine.skills, profile.learning);
    var skillReverse = compareSets(mine.learning, profile.skills);
    var skillMatches = unique(skillForward.matches.concat(skillReverse.matches));
    var skillValues = unique((mine.skills || []).concat(mine.learning || [], profile.skills || [], profile.learning || []));
    var skills = { matches: skillMatches, count: skillMatches.length, total: skillValues.length, ratio: skillValues.length ? skillMatches.length / skillValues.length : 0 };
    var goals = compareSets(mine.goals, profile.goals);
    var prefs = compareSets(mine.collaboration, profile.collaboration);
    var weighted = interests.ratio * 30 + skills.ratio * 30 + goals.ratio * 25 + prefs.ratio * 15;
    function explanation(label, result, noun) {
      if (!result.total) return label + ": no relevant values available";
      return label + ": " + result.count + "/" + result.total + " " + noun +
        (result.count ? " (" + result.matches.slice(0, 3).join(", ") + ")" : " (no overlap)");
    }
    return { score: Math.round(weighted), reasons: [
      explanation("Shared interests", interests, "unique values"),
      explanation("Complementary skills", skills, "relevant skills"),
      explanation("Shared goals", goals, "unique values"),
      explanation("Collaboration preferences", prefs, "unique values")
    ] };
  }
  function getMine() { if (connected) return current; try{return JSON.parse(localStorage.getItem(STORAGE)||"null");}catch(e){return null;} }
  function card(p,mine) {
    var match=score(p,mine), initials=p.name.split(" ").map(function(x){return x[0];}).slice(0,2).join("").toUpperCase();
    return '<article class="card ccircle-person"><div class="ccircle-person__top"><span class="ccircle-avatar" aria-hidden="true">'+esc(initials)+'</span><div><h3>'+esc(p.name)+'</h3><p>'+esc(p.course)+' · Batch '+esc(p.batch)+'</p></div></div>'+(connected ? '' : '<span class="badge badge--muted">DEMO PROFILE · NOT VERIFIED</span>')+'<p class="ccircle-person__intro">'+esc(p.intro)+'</p><div class="ccircle-meta"><strong>Interests</strong><div class="ccircle-tags">'+p.interests.map(function(x){return '<span>'+esc(x)+'</span>';}).join("")+'</div></div><div class="ccircle-meta"><strong>Skills</strong><div class="ccircle-tags">'+p.skills.map(function(x){return '<span>'+esc(x)+'</span>';}).join("")+'</div></div><div class="ccircle-match"><div><strong>'+match.score+'% match</strong><span>Illustrative rule-based score</span></div><div class="ccircle-match__bar"><i style="width:'+match.score+'%"></i></div></div>'+(match.reasons.length?'<p class="ccircle-reasons">'+match.reasons.map(esc).join(" · ")+'</p>':'<p class="ccircle-reasons">Add interests and goals to see matching reasons.</p>')+(connected ? CC.components.messageLink(p, true) : '<button type="button" class="btn btn--outline btn--sm" disabled>Demo profile</button>')+'</article>';
  }
  function renderStudents() {
    var mine=getMine(), q=$("#circle-search").value.trim().toLowerCase(), course=$("#circle-course").value, batch=$("#circle-batch").value, interest=$("#circle-interest").value, skill=$("#circle-skill").value, level=$("#circle-experience").value, collab=$("#circle-collab").value;
    var results=profiles.filter(function(p){return (!q||[p.name,p.intro].concat(p.interests,p.skills,p.learning,p.goals).join(" ").toLowerCase().indexOf(q)>-1)&&(!course||p.course===course)&&(!batch||p.batch===batch)&&(!interest||p.interests.indexOf(interest)>-1)&&(!skill||p.skills.indexOf(skill)>-1)&&(!level||p.level===level)&&(!collab||p.collaboration.indexOf(collab)>-1);});
    if($("#circle-sort").value==="name")results.sort(function(a,b){return a.name.localeCompare(b.name);});else results.sort(function(a,b){return score(b,mine).score-score(a,mine).score;});
    $("#circle-result-count").textContent=results.length+(connected ? " " : " sample ")+(results.length===1?"profile":"profiles");
    grid.innerHTML=results.length?results.map(function(p){return card(p,mine);}).join(""):'<div class="panel ccircle-empty"><h3>No profiles match</h3><p>Try clearing one or more filters.</p></div>';
  }
  function populateFilters() {
    if (connected) {
      ["course", "batch"].forEach(function (key) {
        var select = $("#circle-" + key);
        select.length = 1;
        unique(profiles.map(function (p) { return p[key]; })).sort().forEach(function (v) { select.add(new Option(v, v)); });
      });
    }
    var interests=unique([].concat.apply([],profiles.map(function(p){return p.interests;}))).sort(), skills=unique([].concat.apply([],profiles.map(function(p){return p.skills;}))).sort();
    $("#circle-interest").insertAdjacentHTML("beforeend",interests.map(function(x){return '<option>'+esc(x)+'</option>';}).join(""));
    $("#circle-skill").insertAdjacentHTML("beforeend",skills.map(function(x){return '<option>'+esc(x)+'</option>';}).join(""));
  }
  function renderIdeas() {
    var visible=ideas.filter(function(i){return !activeCategory||i.type===activeCategory;});
    ideaGrid.innerHTML = visible.map(function (idea) {
      var action = "";
      if (connected) {
        action = idea.owner === CC.session.profileId
          ? '<button type="button" class="btn btn--outline btn--sm" data-remove="' + esc(idea.id) + '">Remove idea</button>'
          : CC.components.messageLink({id: idea.owner}, true);
      }
      return '<article class="card ccircle-idea"><div class="ccircle-idea__top"><span class="badge badge--primary">' +
        esc(idea.type) + '</span>' + (connected ? '' : '<span class="badge badge--muted">SAMPLE IDEA</span>') +
        '</div><h3>' + esc(idea.title) + '</h3><p>' + esc(idea.description) + '</p><div class="ccircle-tags">' +
        (idea.skills || []).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join("") +
        '</div><div class="ccircle-idea__foot"><span>Posted by ' + esc(idea.author || "Demo user") + '</span>' +
        action + '</div></article>';
    }).join("") || '<div class="panel">No ideas in this category yet.</div>';
  }
  function renderAccountSummary() {
    var summary = $("#circle-account-summary");
    var account = CC.auth && typeof CC.auth.current === "function" ? CC.auth.current() : null;
    if (connected) {
      summary.innerHTML = owner ? '<strong>' + esc(owner.name) + '</strong> · ' + esc(owner.department) + ' · ' + esc(owner.batch)
        : '<a href="my-profile.html">Publish your directory profile</a> before sharing interests or posting an idea.';
      return;
    }
    if (!account) {
      summary.innerHTML = '<strong>Existing student profile</strong><p>No local demo session is available. You can still use this standalone demonstration profile.</p>';
      return;
    }
    var details = [];
    if (account.name) details.push("<span><strong>Name:</strong> " + esc(account.name) + "</span>");
    if (account.department) details.push("<span><strong>Department:</strong> " + esc(CC.utils.lookup("departments", account.department)) + "</span>");
    if (account.batch) details.push("<span><strong>Batch:</strong> " + esc(account.batch) + "</span>");
    summary.innerHTML = '<strong>Existing local demo profile</strong>' +
      (details.length ? '<div class="ccircle-account-summary__details">' + details.join("") + "</div>" : "<p>Name, department or batch details are not available in the current demo profile.</p>") +
      '<p>These details are read from this browser session only. This is not verified student authentication. Course is not a separate field in the current profile structure.</p>';
  }
  function fillForm() {var mine=getMine()||{};$("#circle-intro").value=mine.intro||"";$("#circle-goals").value=(mine.goals||[]).join(", ");$("#circle-interests").value=(mine.interests||[]).join(", ");$("#circle-skills").value=(mine.skills||[]).join(", ");$("#circle-learning").value=(mine.learning||[]).join(", ");$("#circle-level").value=mine.level||"Beginner";$("#circle-preferences").value=mine.collaboration&&mine.collaboration[0]||"Learning partner";}
  function bind() {
    ["circle-search","circle-course","circle-batch","circle-interest","circle-skill","circle-experience","circle-collab","circle-sort"].forEach(function(id){$("#"+id).addEventListener(id==="circle-search"?"input":"change",renderStudents);});
    $("#circle-clear").addEventListener("click",function(){$("#circle-search").value="";["circle-course","circle-batch","circle-interest","circle-skill","circle-experience","circle-collab"].forEach(function(id){$("#"+id).value="";});renderStudents();});
    async function saveInterests(value) {
      var status = $("#circle-profile-status"), form = $("#circle-profile-form");
      form.inert = true;
      status.textContent = "";
      try {
        if (connected) {
          await CC.college.api("me/hub/interests", { interests: value });
          current = value;
        } else if (value) localStorage.setItem(STORAGE, JSON.stringify(value));
        else localStorage.removeItem(STORAGE);
        status.textContent = connected ? (value ? "Interests shared in Campus Hub." : "Interests removed.")
          : (value ? "Saved in this browser only." : "Local demo profile reset.");
        if (!value) fillForm();
        renderStudents();
      } catch (err) {
        status.textContent = connected ? err.message : (value
          ? "Could not save your demo profile. Your previous saved profile has been kept. Check browser storage and try again."
          : "Could not reset your demo profile. Your existing form values and saved profile have been kept.");
      } finally { form.inert = false; }
    }
    $("#circle-profile-form").addEventListener("submit", function (e) {
      e.preventDefault();
      saveInterests({
        intro: $("#circle-intro").value.trim(), goals: list($("#circle-goals").value),
        interests: list($("#circle-interests").value), skills: list($("#circle-skills").value),
        learning: list($("#circle-learning").value), level: $("#circle-level").value,
        collaboration: [$("#circle-preferences").value]
      });
    });
    $("#circle-profile-reset").addEventListener("click", function () { saveInterests(null); });
    document.querySelectorAll("[data-idea-category]").forEach(function(b){b.addEventListener("click",function(){activeCategory=b.getAttribute("data-idea-category");document.querySelectorAll("[data-idea-category]").forEach(function(x){x.classList.toggle("is-active",x===b);});renderIdeas();});});
    $("#circle-new-idea").addEventListener("click",function(){$("#circle-idea-form").hidden=!$("#circle-idea-form").hidden;});
    $("#circle-cancel-idea").addEventListener("click",function(){$("#circle-idea-form").hidden=true;});
    $("#circle-idea-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      var form = event.currentTarget, status = $("#circle-idea-status");
      var idea = { title: $("#idea-title").value.trim(), description: $("#idea-description").value.trim(),
        skills: list($("#idea-skills").value), type: $("#idea-type").value };
      if (!idea.title || !idea.description) { status.textContent = "Enter both an idea title and description."; return; }
      form.inert = true;
      status.textContent = "";
      try {
        if (connected) {
          var response = await CC.college.api("me/hub/ideas", idea);
          idea = Object.assign(response.data, { owner: CC.session.profileId, author: CC.session.name });
        } else {
          Object.assign(idea, { id: "local-" + Date.now(), author: "Your local demo", sample: true });
          localStorage.setItem(IDEA_STORAGE, JSON.stringify([idea].concat(ideas).filter(function (i) {
            return String(i.id).indexOf("local-") === 0;
          })));
        }
      } catch (err) {
        status.textContent = connected ? err.message : "Could not save this idea in your browser. The idea was not added; your form is still open. Check browser storage and try again.";
        return;
      } finally { form.inert = false; }
      ideas.unshift(idea);
      form.reset();
      form.hidden = true;
      status.textContent = connected ? "Idea shared in Campus Hub." : "Idea saved in this browser only.";
      document.querySelector('[data-idea-category=""]').click();
    });
    if (connected) ideaGrid.addEventListener("click", async function (e) {
      var id = e.target.dataset.remove;
      if (!id || !confirm("Remove your idea from Campus Hub?")) return;
      try {
        await CC.college.api("me/hub/ideas/" + encodeURIComponent(id) + "/remove", {});
        ideas = ideas.filter(function (idea) { return idea.id !== id; });
        renderIdeas();
        $("#circle-idea-status").textContent = "Idea removed.";
      } catch (error) { $("#circle-idea-status").textContent = error.message; }
    });
  }

  function start() {
    renderAccountSummary(); populateFilters(); fillForm(); bind(); renderStudents(); renderIdeas();
  }

  if (connected) {
    $("#circle-profile-form").inert = true;
    CC.api.profiles.list().then(function (rows) {
      rows.forEach(function (row) {
        if (row.id === CC.session.profileId) {
          owner = row;
          current = row.interests || null;
        } else if (row.interests) {
          profiles.push(Object.assign({}, row.interests, {
            name: row.name, id: row.id, course: row.department, batch: String(row.batch)
          }));
        }
        (row.ideas || []).forEach(function (idea) {
          ideas.push(Object.assign({}, idea, { owner: row.id, author: row.name }));
        });
      });
      $("#circle-profile-form").inert = false;
      start();
    }).catch(function (err) { grid.textContent = err.message; });
  } else {
    try {
      var saved = JSON.parse(localStorage.getItem(IDEA_STORAGE) || "[]");
      if (Array.isArray(saved)) ideas = ideas.concat(saved);
    } catch (e) { /* Storage unavailable. The sample catalogue still works. */ }
    start();
  }
});
