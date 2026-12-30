"use strict";

const express = require("express");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { siteCopy } = require("./site-copy");
const { sessionInfo } = require("./routes/access");

const root = resolve(__dirname, "../..");
const read = file => readFileSync(resolve(root, file), "utf8");
const publicPages = ["index", "about", "contact", "faq", "terms", "privacy", "thank-you", "coming-soon"];
const studentPages = ["campus-hub", "opportunities", "resources", "events", "profile"];
const accountPages = ["login", "register", "verify", "admin", "my-profile", "messages", "profile"];

// Reuse the KIET pages. The static preview's sign-in, profile and messaging
// controllers must never handle college sessions.
function site({ auth, isDatabaseReady, practiceHtml }) {
  const router = express.Router();
  for (const directory of ["img", "css"]) {
    router.use("/assets/" + directory, express.static(resolve(root, "assets", directory), {
      redirect: false, index: false, cacheControl: false
    }));
  }
  function asset(url, file) {
    router.get(url, (_req, res) => res.sendFile(resolve(root, file), { cacheControl: false }));
  }
  asset("/site.webmanifest", "site.webmanifest");
  asset("/catalog.js", "assets/js/data.js");
  for (const file of ["app", "components", "profile-links", "pages/home", "pages/people", "pages/campus-circle",
    "pages/opportunities", "pages/events", "pages/resources", "pages/faq"]) {
    asset("/assets/js/" + file + ".js", "assets/js/" + file + ".js");
  }
  for (const file of ["college.js", "portal.css", "portal.js", "messages.js"]) {
    asset("/" + file, "server/public/" + file);
  }
  router.get(["/campus-circle.html", "/people.html"], (_req, res) => res.redirect(303, "/campus-hub.html"));

  const shell = practiceHtml || read("server/public/index.html");
  const templates = new Map();
  for (const name of new Set([...publicPages, ...studentPages, ...accountPages])) {
    const html = accountPages.includes(name) ? shell.replace('data-page="account"', 'data-page="' + name + '"')
      : siteCopy(name, read(name + ".html"));
    templates.set("/" + name + ".html", html
      .replace(/<link [^>]*https:\/\/fonts\.[^>]*>|<script>[\s\S]*?<\/script>/g, "")
      .replace(/<script src="assets\/js\/(?:campus-circle-data|pages\/(?:contact|coming-soon|thank-you))\.js" defer><\/script>/g, "")
      .replace('src="assets/js/data.js"', 'src="/catalog.js"')
      .replace('src="assets/js/app.js" defer></script>', 'src="assets/js/app.js" defer></script>\n  <script src="/college.js" defer></script>')
      .replaceAll("Open demo", "Sign in"));
  }
  router.get(["/", ...templates.keys()], async (req, res) => {
    const path = req.path === "/" ? "/index.html" : req.path.toLowerCase();
    const name = path.slice(1, -5);
    if (!templates.has(path)) return res.sendStatus(404);
    let session = null;
    if (auth && req.headers.cookie && isDatabaseReady()) {
      try {
        await auth.refresh(req);
        session = sessionInfo(req);
      } catch (error) {
        if (error.status !== 401) throw error;
      }
    }
    const staff = session?.role === "reviewer";
    const approved = session?.status === "approved";
    const landing = staff ? "/admin.html" : !approved ? "/login.html" :
      session.role === "alumni" ? "/my-profile.html" : "/campus-hub.html";
    if (name === "index" && req.query.error) {
      return res.redirect(303, "/login.html?error=" + (req.query.error === "alumni" ? "alumni" : "signin"));
    }
    if (name === "index" && session && (staff || !approved || session.role === "alumni")) return res.redirect(303, landing);
    if (["login", "register", "verify"].includes(name)) {
      if (staff || approved) return res.redirect(303, landing);
    } else if (!publicPages.includes(name)) {
      if (name === "admin" ? !staff : !approved || (studentPages.includes(name) && session.role !== "student")) {
        return res.redirect(303, landing);
      }
    }
    // Encode only the same safe fields as GET /session. No token, email or phone.
    const account = encodeURIComponent(JSON.stringify(session));
    res.send(templates.get(path).replace("<body ", '<body data-account="' + account +
      '" data-mode="' + (practiceHtml ? "practice" : "college") + '" '));
  });
  return router;
}

module.exports = { site };
