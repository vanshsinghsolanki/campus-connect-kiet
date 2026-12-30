"use strict";

// Keep contact exchange in private conversations. This screens common formats, not every disguise.
function hasContact(text) {
  return /@|(?:\+?\d[\s().-]*){9,}/u.test(text.normalize("NFKC"));
}

module.exports = { hasContact };
