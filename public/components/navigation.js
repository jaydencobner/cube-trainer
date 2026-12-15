"use strict";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

if (location.protocol === "http:" || location.protocol === "https:") {
  byId("account-link").hidden = false;
}

async function loadProfile() {
  try {
    const res = await fetch("/api/v1/account/me", {signal:AbortSignal.timeout(3000)});
    return res.ok ? (await res.json()).user : null;
  } catch { return null; }
}
const profileRequest = !byId("account-link").hidden && typeof fetch === "function" ? loadProfile() : null;
if (profileRequest) {
  window.addEventListener("pageshow", async event => {
    if (event.persisted) return location.reload();
    const link = byId("account-link");
    link.textContent = "Profiles";
    link.textContent = (await profileRequest)?.username || "Profiles";
  });
}
