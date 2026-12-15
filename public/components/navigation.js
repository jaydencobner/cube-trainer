"use strict";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
function link(parent, href, label) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.textContent = label;
  byId(parent).append(anchor);
  return anchor;
}

if (location.protocol === "http:" || location.protocol === "https:") {
  byId("account-link").hidden = false;
}
