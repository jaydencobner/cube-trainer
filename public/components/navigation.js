"use strict";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

if (location.protocol === "http:" || location.protocol === "https:") {
  byId("account-link").hidden = false;
}
