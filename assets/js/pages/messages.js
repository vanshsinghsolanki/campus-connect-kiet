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
  var conversations;
  try{var saved=JSON.parse(localStorage.getItem(KEY)||"null");conversations=Array.isArray(saved)?saved.filter(function(c){return c&&typeof c.id==="string"&&typeof c.name==="string"&&typeof c.role==="string"&&Array.isArray(c.messages)&&Array.isArray(c.skills)&&c.messages.every(function(m){return m&&typeof m.text==="string"&&(m.from==="me"||m.from==="them");});}):samples;if(!conversations.length)conversations=samples;}catch(e){conversations=samples;}
  var selected=null,filter="all",shell=$("#messages-list").closest(".messages-shell");
  function persist(){try{localStorage.setItem(KEY,JSON.stringify(conversations));}catch(e){CC.ui.toast("Could not save this demo message in this browser.",{type:"error"});}}
  function latest(c){return c.messages[c.messages.length-1]||{text:"No messages yet",time:""};}
  function initials(name){return name.split(/\s+/).slice(0,2).map(function(x){return x[0];}).join("").toUpperCase();}
  function renderList(){
    var q=$("#messages-search").value.trim().toLowerCase();
    var list=conversations.filter(function(c){return (!q||(c.name+" "+c.role+" "+latest(c).text).toLowerCase().indexOf(q)>-1)&&(filter!=="unread"||c.unread>0)&&(filter!=="mentorship"||c.type==="Mentorship");});
    $("#messages-total").textContent=conversations.length+" conversations";
    $("#messages-list").innerHTML=list.length?list.map(function(c){var last=latest(c);return '<button type="button" class="messages-conversation '+(selected===c.id?"is-active":"")+'" data-conversation="'+esc(c.id)+'"><span class="messages-avatar messages-avatar--small">'+esc(initials(c.name))+'</span><span class="messages-conversation__copy"><span class="messages-conversation__row"><strong>'+esc(c.name)+'</strong><time>'+esc(last.time)+'</time></span><span class="messages-conversation__preview">'+esc((last.from==="me"?"You: ":"")+last.text)+'</span>'+(c.unread?'<span class="messages-unread">'+c.unread+'</span>':'')+'</span></button>';}).join(""):'<div class="messages-empty"><h3>No conversations found</h3><p>Try another search or filter.</p></div>';
    Array.prototype.forEach.call(document.querySelectorAll("[data-conversation]"),function(b){b.addEventListener("click",function(){openConversation(b.getAttribute("data-conversation"));});});
  }
  function renderProfile(c){$("#messages-profile").innerHTML='<div class="messages-profile__card"><div class="messages-avatar">'+esc(initials(c.name))+'</div><h3>'+esc(c.name)+'</h3><span>'+esc(c.role)+'</span><p>'+esc(c.about)+'</p><div>'+c.skills.map(function(s){return '<span class="messages-profile__tag">'+esc(s)+'</span>';}).join("")+'</div><p><span class="badge badge--muted">FICTIONAL DEMO PROFILE</span></p></div>';}
  function renderThread(c){$("#messages-thread").innerHTML='<div class="messages-day">Conversation preview · Demo data</div>'+c.messages.map(function(m){return '<div class="messages-bubble messages-bubble--'+(m.from==="me"?"mine":"theirs")+'">'+esc(m.text).replace(/\n/g,"<br>")+'<time>'+esc(m.time||"Just now")+'</time></div>';}).join("");$("#messages-thread").scrollTop=$("#messages-thread").scrollHeight;}
  function openConversation(id){selected=id;var c=conversations.filter(function(x){return x.id===id;})[0];if(!c)return;c.unread=0;$("#messages-empty").hidden=true;$("#messages-active").hidden=false;shell.classList.add("is-chat-open");$("#messages-person-avatar").textContent=initials(c.name);$("#messages-person-name").textContent=c.name;$("#messages-person-meta").textContent=c.role;renderThread(c);renderProfile(c);renderList();persist();$("#messages-input").focus();}
  function send(text){var c=conversations.filter(function(x){return x.id===selected;})[0];if(!c)return;c.messages.push({from:"me",text:text,time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})});persist();renderThread(c);renderList();}
  $("#messages-search").addEventListener("input",renderList);
  Array.prototype.forEach.call(document.querySelectorAll("[data-filter]"),function(b){b.addEventListener("click",function(){filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(function(x){x.classList.toggle("is-active",x===b);x.setAttribute("aria-pressed",x===b?"true":"false");});renderList();});});
  $("#messages-compose").addEventListener("submit",function(e){e.preventDefault();var input=$("#messages-input"),value=input.value.trim();if(!value)return;if(!selected){CC.ui.toast("Choose a conversation first.","info");return;}send(value);input.value="";});
  $("#messages-input").addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("#messages-compose").requestSubmit();}});
  function startDemo(){var c=conversations.filter(function(x){return x.id==="demo-b";})[0];if(!c){c={id:"demo-b",name:"Ananya Verma",role:"Alumni · Software Engineer",type:"Mentorship",about:"Fictional alumni demo profile.",skills:["Python","Backend"],unread:0,messages:[]};conversations.unshift(c);persist();}openConversation(c.id);}
  $("#messages-new").addEventListener("click",startDemo);$("#messages-empty-new").addEventListener("click",startDemo);
  $("#messages-back").addEventListener("click",function(){shell.classList.remove("is-chat-open");});
  renderList();
});