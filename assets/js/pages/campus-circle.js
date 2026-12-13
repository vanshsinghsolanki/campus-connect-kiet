/** Campus Circle — isolated frontend demonstration module. No real student accounts or network actions. */
CC.page("campus-circle", function () {
  "use strict";
  var $ = CC.utils.$, esc = CC.utils.escapeHtml, data = window.CC_CIRCLE_DEMO || {profiles:[],ideas:[]};
  var STORAGE = "cc:circle:demo-profile:v1", IDEA_STORAGE = "cc:circle:demo-ideas:v1";
  var profiles = data.profiles.slice(), ideas = data.ideas.slice(), activeCategory = "";
  var grid = $("#circle-student-grid"), ideaGrid = $("#circle-idea-grid");
  function list(value) { return String(value || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0,20); }
  function unique(values) { return values.reduce(function (out,v) { if (v && out.indexOf(v) < 0) out.push(v); return out; }, []); }
  function overlap(a,b) { var right=(b||[]).map(function(x){return x.toLowerCase();}); return unique(a||[]).filter(function(x){return right.indexOf(x.toLowerCase())>-1;}); }
  function score(profile, mine) {
    if (!mine) return {score:0,reasons:[]};
    var interests=overlap(mine.interests,profile.interests), skills=overlap(mine.skills,profile.learning).concat(overlap(mine.learning,profile.skills));
    var goals=overlap(mine.goals,profile.goals), prefs=overlap(mine.collaboration,profile.collaboration);
    var components=[{weight:30,hit:interests.length>0},{weight:30,hit:skills.length>0},{weight:25,hit:goals.length>0},{weight:15,hit:prefs.length>0}];
    var available=components.filter(function(c){return c.hit;}).reduce(function(s,c){return s+c.weight;},0);
    var score=components.reduce(function(s,c){return s+(c.hit?c.weight:0);},0);
    var reasons=[]; if(interests.length)reasons.push("Shared interests: "+interests.slice(0,2).join(", "));
    if(skills.length)reasons.push("Complementary skills: "+unique(skills).slice(0,2).join(", "));
    if(goals.length)reasons.push("Similar goals: "+goals.join(", "));
    if(prefs.length)reasons.push("Same collaboration preference");
    return {score:available?score:0,reasons:reasons};
  }
  function getMine() { try{return JSON.parse(localStorage.getItem(STORAGE)||"null");}catch(e){return null;} }
  function card(p,mine) {
    var match=score(p,mine), initials=p.name.split(" ").map(function(x){return x[0];}).slice(0,2).join("").toUpperCase();
    return '<article class="card ccircle-person"><div class="ccircle-person__top"><span class="ccircle-avatar" aria-hidden="true">'+esc(initials)+'</span><div><h3>'+esc(p.name)+'</h3><p>'+esc(p.course)+' · Batch '+esc(p.batch)+'</p></div></div><span class="badge badge--muted">DEMO PROFILE · NOT VERIFIED</span><p class="ccircle-person__intro">'+esc(p.intro)+'</p><div class="ccircle-meta"><strong>Interests</strong><div class="ccircle-tags">'+p.interests.map(function(x){return '<span>'+esc(x)+'</span>';}).join("")+'</div></div><div class="ccircle-meta"><strong>Skills</strong><div class="ccircle-tags">'+p.skills.map(function(x){return '<span>'+esc(x)+'</span>';}).join("")+'</div></div><div class="ccircle-match"><div><strong>'+match.score+'% match</strong><span>Illustrative rule-based score</span></div><div class="ccircle-match__bar"><i style="width:'+match.score+'%"></i></div></div>'+(match.reasons.length?'<p class="ccircle-reasons">'+match.reasons.map(esc).join(" · ")+'</p>':'<p class="ccircle-reasons">Add interests and goals to see matching reasons.</p>')+'<button type="button" class="btn btn--outline btn--sm" disabled title="Available after secure student verification">Connect · Coming later</button></article>';
  }
  function renderStudents() {
    var mine=getMine(), q=$("#circle-search").value.trim().toLowerCase(), course=$("#circle-course").value, batch=$("#circle-batch").value, interest=$("#circle-interest").value, skill=$("#circle-skill").value, level=$("#circle-experience").value, collab=$("#circle-collab").value;
    var results=profiles.filter(function(p){return (!q||[p.name,p.intro].concat(p.interests,p.skills,p.learning,p.goals).join(" ").toLowerCase().indexOf(q)>-1)&&(!course||p.course===course)&&(!batch||p.batch===batch)&&(!interest||p.interests.indexOf(interest)>-1)&&(!skill||p.skills.indexOf(skill)>-1)&&(!level||p.level===level)&&(!collab||p.collaboration.indexOf(collab)>-1);});
    if($("#circle-sort").value==="name")results.sort(function(a,b){return a.name.localeCompare(b.name);});else results.sort(function(a,b){return score(b,mine).score-score(a,mine).score;});
    $("#circle-result-count").textContent=results.length+" sample "+(results.length===1?"profile":"profiles");
    grid.innerHTML=results.length?results.map(function(p){return card(p,mine);}).join(""):'<div class="panel ccircle-empty"><h3>No sample profiles match</h3><p>Try clearing one or more filters.</p></div>';
  }
  function populateFilters() {
    var interests=unique([].concat.apply([],profiles.map(function(p){return p.interests;}))).sort(), skills=unique([].concat.apply([],profiles.map(function(p){return p.skills;}))).sort();
    $("#circle-interest").insertAdjacentHTML("beforeend",interests.map(function(x){return '<option>'+esc(x)+'</option>';}).join(""));
    $("#circle-skill").insertAdjacentHTML("beforeend",skills.map(function(x){return '<option>'+esc(x)+'</option>';}).join(""));
  }
  function renderIdeas() {
    var visible=ideas.filter(function(i){return !activeCategory||i.type===activeCategory;});
    ideaGrid.innerHTML=visible.map(function(i){return '<article class="card ccircle-idea"><div class="ccircle-idea__top"><span class="badge badge--primary">'+esc(i.type)+'</span><span class="badge badge--muted">SAMPLE IDEA</span></div><h3>'+esc(i.title)+'</h3><p>'+esc(i.description)+'</p><div class="ccircle-tags">'+(i.skills||[]).map(function(s){return '<span>'+esc(s)+'</span>';}).join("")+'</div><div class="ccircle-idea__foot"><span>Posted by '+esc(i.author||"Demo user")+'</span><button class="btn btn--outline btn--sm" type="button" disabled title="Applications require secure authentication">Express interest · Coming later</button></div></article>';}).join("")||'<div class="panel">No ideas in this category yet.</div>';
  }
  function fillForm() {var mine=getMine()||{};$("#circle-intro").value=mine.intro||"";$("#circle-goals").value=(mine.goals||[]).join(", ");$("#circle-interests").value=(mine.interests||[]).join(", ");$("#circle-skills").value=(mine.skills||[]).join(", ");$("#circle-learning").value=(mine.learning||[]).join(", ");$("#circle-level").value=mine.level||"Beginner";$("#circle-preferences").value=mine.collaboration&&mine.collaboration[0]||"Learning partner";}
  function bind() {
    ["circle-search","circle-course","circle-batch","circle-interest","circle-skill","circle-experience","circle-collab","circle-sort"].forEach(function(id){$("#"+id).addEventListener(id==="circle-search"?"input":"change",renderStudents);});
    $("#circle-clear").addEventListener("click",function(){$("#circle-search").value="";["circle-course","circle-batch","circle-interest","circle-skill","circle-experience","circle-collab"].forEach(function(id){$("#"+id).value="";});renderStudents();});
    $("#circle-profile-form").addEventListener("submit",function(e){e.preventDefault();var mine={intro:$("#circle-intro").value.trim(),goals:list($("#circle-goals").value),interests:list($("#circle-interests").value),skills:list($("#circle-skills").value),learning:list($("#circle-learning").value),level:$("#circle-level").value,collaboration:[$("#circle-preferences").value]};try{localStorage.setItem(STORAGE,JSON.stringify(mine));$("#circle-profile-status").textContent="Saved in this browser only.";renderStudents();}catch(err){$("#circle-profile-status").textContent="Could not save in this browser.";}}); 
    $("#circle-profile-reset").addEventListener("click",function(){localStorage.removeItem(STORAGE);fillForm();$("#circle-profile-status").textContent="Local demo profile reset.";renderStudents();});
    document.querySelectorAll("[data-idea-category]").forEach(function(b){b.addEventListener("click",function(){activeCategory=b.getAttribute("data-idea-category");document.querySelectorAll("[data-idea-category]").forEach(function(x){x.classList.toggle("is-active",x===b);});renderIdeas();});});
    $("#circle-new-idea").addEventListener("click",function(){$("#circle-idea-form").hidden=!$("#circle-idea-form").hidden;});
    $("#circle-cancel-idea").addEventListener("click",function(){$("#circle-idea-form").hidden=true;});
    $("#circle-idea-form").addEventListener("submit",function(e){e.preventDefault();var title=$("#idea-title").value.trim(),description=$("#idea-description").value.trim();if(!title||!description)return;ideas.unshift({id:"local-"+Date.now(),title:title,description:description,skills:list($("#idea-skills").value),type:$("#idea-type").value,author:"Your local demo",sample:true});try{localStorage.setItem(IDEA_STORAGE,JSON.stringify(ideas.filter(function(i){return String(i.id).indexOf("local-")===0;})));}catch(err){}$("#circle-idea-form").reset();$("#circle-idea-form").hidden=true;renderIdeas();});
  }
  try {var saved=JSON.parse(localStorage.getItem(IDEA_STORAGE)||"[]");if(Array.isArray(saved))ideas=ideas.concat(saved);}catch(e){}
  populateFilters();fillForm();bind();renderStudents();renderIdeas();
});