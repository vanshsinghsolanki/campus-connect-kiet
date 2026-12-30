"use strict";

const { execFile } = require("node:child_process");
const { ApiError } = require("./http");

const MAX_BYTES = 8 * 1024 * 1024;
const temporaryFailure = () => new ApiError(503, "SCAN_UNAVAILABLE", "File checking unavailable. Try later.");

// No shell, user filenames, public file paths or transfers to third-party scanning services.
function scanWithClamAV(bytes) {
  return new Promise((resolve, reject) => {
    const scanner = execFile("clamdscan", ["--stream", "--no-summary", "-"],
      { timeout: 20000, maxBuffer: 4096, killSignal: "SIGKILL" }, (error, output) => {
        if (error?.code === 1) return reject(new ApiError(422, "FILE_REJECTED", "This file cannot be sent."));
        if (error || !/^(stream|stdin): OK$/.test(output.trim())) return reject(temporaryFailure());
        resolve(true);
      });
    scanner.stdin.on("error", () => reject(temporaryFailure()));
    scanner.stdin.end(bytes);
  });
}

// Detect the allowed formats from bytes, never trust an extension or a browser MIME type.
function fileFormat(data) {
  if (!Buffer.isBuffer(data) || !data.length || data.length > MAX_BYTES) {
    throw new ApiError(400, "INVALID_SIZE", "Choose a non-empty file up to 8 MiB.");
  }
  const starts = hex => data.subarray(0, hex.length / 2).equals(Buffer.from(hex, "hex"));
  const ends = hex => data.subarray(-hex.length / 2).equals(Buffer.from(hex, "hex"));
  if (data.length > 32 && starts("ffd8ff") && ends("ffd9")) return "jpg";
  if (data.length > 44 && starts("89504e470d0a1a0a0000000d49484452") && ends("49454e44ae426082")) return "png";
  if (data.length > 32 && data.toString("latin1", 4, 8) === "ftyp" &&
      /^(isom|iso[2-9]|avc1|mp4[12]|M4V )$/.test(data.toString("latin1", 8, 12)) &&
      data.includes("moov") && data.includes("mdat")) return "mp4";
  if (data.length > 32 && starts("255044462d") && /%%EOF\s*$/.test(data.subarray(-64).toString("latin1"))) {
    if (!/\/(JavaScript|JS|Launch|OpenAction|EmbeddedFile|Encrypt)\b/i.test(data.toString("latin1"))) return "pdf";
  } else if (data.length <= 256 * 1024) {
    const { isUtf8 } = require("node:buffer");
    if (isUtf8(data) && !/[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(data.toString("utf8"))) return "txt";
  }
  throw new ApiError(415, "INVALID_FILE", "Choose a JPEG, PNG, MP4, plain PDF or small text file.");
}

async function checkFile(data, scan) {
  const format = fileFormat(data);
  if (!scan || await scan(data) !== true) throw temporaryFailure();
  return { format, bytes: data, size: data.length };
}

module.exports = { MAX_BYTES, checkFile, scanWithClamAV };
