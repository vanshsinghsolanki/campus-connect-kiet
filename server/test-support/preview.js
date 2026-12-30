"use strict";

// The static prototype has its own origin. Only explicitly public files are served.
const express = require("express");
const { resolve } = require("node:path");

const root = resolve(__dirname, "../..");
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  if (!["127.0.0.1:5500", "localhost:5500"].includes(req.headers.host)) return res.sendStatus(403);
  next();
});
app.use("/assets", express.static(resolve(root, "assets")));
app.get("/", (_req, res) => res.sendFile("index.html", { root }));
app.get(/^\/(?:[a-z0-9-]+\.html|site\.webmanifest|robots\.txt)$/, (req, res) => {
  res.sendFile(req.path.slice(1), { root });
});
app.listen(5500, "127.0.0.1", () => console.log("Fictional website preview at http://127.0.0.1:5500"))
  .on("error", () => { console.error("Preview port 5500 is unavailable."); process.exitCode = 1; });
