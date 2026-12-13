"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const ignored = new Set([".git", "node_modules"]);
const files = [];

function walk(directory) {
  fs.readdirSync(directory, { withFileTypes: true }).forEach(function (entry) {
    if (entry.isDirectory() && ignored.has(entry.name)) return;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute);
    else files.push(absolute);
  });
}

function relative(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function localTarget(source, value) {
  const raw = value.trim();
  if (!raw || raw.charAt(0) === "#" || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return null;
  const pathname = raw.split(/[?#]/, 1)[0];
  if (!pathname) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (_error) {
    return { error: "contains invalid URL encoding" };
  }
  const target = decoded.charAt(0) === "/"
    ? path.resolve(root, "." + decoded)
    : path.resolve(path.dirname(source), decoded);
  if (target !== root && !target.startsWith(root + path.sep)) {
    return { error: "resolves outside the repository" };
  }
  return target;
}

walk(root);

const htmlFiles = files.filter(function (file) { return file.endsWith(".html"); });
const jsFiles = files.filter(function (file) { return file.endsWith(".js"); });
const cssFiles = files.filter(function (file) { return file.endsWith(".css"); });
const errors = [];
let checkedReferences = 0;

htmlFiles.forEach(function (file) {
  const source = fs.readFileSync(file, "utf8");
  const ids = new Set();
  const idPattern = /\bid\s*=\s*(["'])(.*?)\1/gi;
  let match;

  while ((match = idPattern.exec(source))) {
    const id = match[2];
    if (ids.has(id)) errors.push(relative(file) + ": duplicate id \"" + id + "\"");
    ids.add(id);
  }

  const refPattern = /\b(?:href|src)\s*=\s*(["'])(.*?)\1/gi;
  while ((match = refPattern.exec(source))) {
    const target = localTarget(file, match[2]);
    if (!target) continue;
    checkedReferences += 1;
    if (target.error) {
      errors.push(relative(file) + ": " + match[2] + " " + target.error);
    } else if (!fs.existsSync(target)) {
      errors.push(relative(file) + ": missing local reference \"" + match[2] + "\"");
    } else if (fs.statSync(target).isDirectory() && !fs.existsSync(path.join(target, "index.html"))) {
      errors.push(relative(file) + ": directory reference has no index.html \"" + match[2] + "\"");
    }
  }
});

cssFiles.forEach(function (file) {
  const source = fs.readFileSync(file, "utf8");
  const refPattern = /url\(\s*(?:(["'])(.*?)\1|([^)'"]+))\s*\)/gi;
  let match;
  while ((match = refPattern.exec(source))) {
    const value = match[2] || match[3] || "";
    const target = localTarget(file, value);
    if (!target) continue;
    checkedReferences += 1;
    if (target.error) {
      errors.push(relative(file) + ": CSS url(" + value + ") " + target.error);
    } else if (!fs.existsSync(target)) {
      errors.push(relative(file) + ": missing CSS asset \"" + value.trim() + "\"");
    }
  }
});

jsFiles.forEach(function (file) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    errors.push(relative(file) + ": JavaScript syntax check failed\n" + (result.stderr || result.stdout).trim());
  }
});

console.log("Frontend smoke check");
console.log("HTML pages: " + htmlFiles.length);
console.log("JavaScript files syntax-checked: " + jsFiles.length);
console.log("CSS files asset-checked: " + cssFiles.length);
console.log("Local references checked: " + checkedReferences);

if (errors.length) {
  console.error("\nFound " + errors.length + " issue(s):");
  errors.forEach(function (error) { console.error("- " + error); });
  process.exitCode = 1;
} else {
  console.log("No duplicate HTML IDs, missing local assets, or JavaScript syntax errors found.");
}
