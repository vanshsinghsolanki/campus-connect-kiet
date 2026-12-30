"use strict";

// The public GitHub Pages edition describes a static preview. Use the same
// layout with accurate instructions for the server-backed edition.
const help = {
  contact: ["Contact", "For enrollment or access questions, use KIET’s official student support channels. Do not share passwords, codes or private documents here."],
  privacy: ["Privacy and profile visibility",
    "Local practice uses fictional accounts in a temporary database. The practice data disappears when the server stops. Use sample information only.",
    "The college setup uses a server session. Staff review your name and college email, or an invited graduate’s identity and degree. The directory does not display your email or phone.",
    "Publishing shares your listing, any links you add, interests and project ideas with approved students. External websites may expose contact details. Only add profiles you want others to see.",
    "You can remove links, reset interests, remove ideas or hide your listing in My Profile. Hiding removes it from discovery and keeps your existing chats. Republishing restores your shared content.",
    "Messages and attachments are stored on the server and expire after 30 days. Recipients can keep copies. Block someone from their profile or a conversation. Sign out on shared devices."],
  terms: ["Community guidelines",
    "Campus Connect is an independent student project. Local practice is for fictional accounts. College access requires an enrollment check or an invitation for a verified graduate.",
    "Use your own public profile links. Respect other members and keep phone numbers, private documents and confidential information off your listing. Do not impersonate, harass or spam others.",
    "Opportunities, resources and events are sample catalogues. Applications and event registrations are unavailable. Contact college staff with concerns about access."],
  "coming-soon": ["Campus Connect", "Visit Campus Hub to explore the directory or open Messages to continue a conversation."],
  "thank-you": ["Campus Connect", "For college support, use the official KIET channels."]
};

const faq = [
  ["How do I sign in?", "In local practice choose a fictional account. For college access use your KIET Google account and wait for staff approval. Alumni require an invitation after degree verification."],
  ["Who can find me?", "Publish your listing in My Profile to appear in Campus Hub. You can hide it again at any time. Students can message listed alumni, who can reply."],
  ["How do I add LeetCode or other links?", "In My Profile choose Add a profile link, pick a platform, paste your public HTTPS profile URL and save. Only added links appear."],
  ["How do messages work?", "Choose Message on a profile to start a chat. Use Block to stop contact or open Blocked members in Messages to unblock. Messages expire after 30 days."],
  ["Can I apply for jobs or register for events?", "These catalogues contain sample listings. No application or registration is submitted."],
  ["Where is my information stored?", "College data lives on the server. Local practice uses a temporary database that resets on restart. See Privacy for sharing details."]
];

function siteCopy(name, html) {
  if (Object.hasOwn(help, name)) {
    const [title, ...paras] = help[name];
    return html.replace(/<main[\s\S]*?<\/main>/, '<main id="main" class="container section"><article class="panel prose"><h1>' +
      title + '</h1>' + paras.map(text => '<p>' + text + '</p>').join("") + '</article></main>');
  }
  if (name === "faq") {
    const items = faq.map(([q, a]) => '<details><summary>' + q + '</summary><p>' + a + '</p></details>').join("");
    return html.replace(/<section class="faq-group"[\s\S]*<\/section>/,
      '<section class="faq-group"><div class="accordion">' + items + '</div></section>');
  }
  if (name === "about") return html.replace(/<section [^>]*id="stack"[\s\S]*?id="roadmap"[\s\S]*?<\/section>/, "");
  if (["opportunities", "events", "resources"].includes(name)) {
    return html.replace("</h1>", '</h1><p class="muted"><strong>Sample catalogue</strong> · Bookmarks last until you leave the page</p>');
  }
  if (name === "index") return html
    .replace("Interactive prototype", "Student workspace")
    .replace("People Directory", "Campus Hub")
    .replace("“Microsoft”", "“MCA”")
    .replace("Try a sample profile", "Update your profile")
    .replace("Explore fictional skills and interests", "Show your skills and professional profiles")
    .replace(/<strong>Prototype notice<\/strong><span>.*?<\/span>/, "<strong>Directory visibility</strong><span>You decide when to publish or hide your profile.</span>")
    .replace(/<section class="section--tight prototype-snapshot">[\s\S]*?<\/section>/, "")
    .replace("Explore a sample profile", "Sign in")
    .replace("Try the public preview with fictional details.", "Choose your account to get started.")
    .replace("Only the separate college portal can grant access after an enrollment check.", "College access requires a staff review.")
    .replace("Message seniors and alumni, apply to opportunities and join events.", "Share your profile and message peers and mentors.")
    .replace("Sample profile preview", "Campus Hub")
    .replace("Explore sample mentor profiles", "Meet your community")
    .replace("Illustrative profile examples showing how peer guidance and mentorship could work.", "Browse published listings from your directory.")
    .replace("Register in one tap.", "Browse sample listings.")
    .replace(/Create your profile in under two minutes,.*?today\./, "Choose what to share and connect with people across batches.");
  if (name === "campus-hub") return html
    .replace('<option value="connections">Most connected</option>', "")
    .replace("My list", "On this page")
    .replace("Search name, skill, company", "Search name, skill, department")
    .replace("Search by name, skill, company", "Search by name, skill, department")
    .replace("Sample profiles", "Shared interests")
    .replace(" · Demo data", " · Published profiles")
    .replace("Loading demonstration profiles", "Loading profiles")
    .replace(/This local demo profile.*?<\/p>/, "Your interests will be visible to approved students while your listing is published. Reset removes them.</p>")
    .replace("Save demo profile", "Share interests")
    .replace("Explore fictional ideas or add a local demonstration idea of your own.", "Share up to five ideas and message potential teammates.")
    .replace("Saved locally in this browser only.", "Visible to approved students while your listing is published.")
    .replace("Save idea", "Share idea")
    .replace(/Campus Hub is currently a frontend demonstration.*?<\/p>/, "Keep contact details private. Block unwanted messages from a profile or conversation.</p>");
  return html;
}

module.exports = { siteCopy };
