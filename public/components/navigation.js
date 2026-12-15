"use strict";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

if (location.protocol === "http:" || location.protocol === "https:") {
  byId("account-link").hidden = false;
}

if (!byId("account-link").hidden && typeof fetch === "function") {
  window.addEventListener("pageshow", async () => {
    const link = byId("account-link");
    link.textContent = "Profiles";
    try {
      const res = await fetch("/api/v1/account/me");
      if (res.ok) link.textContent = (await res.json()).user?.username || "Profiles";
    } catch { /* Guest drills remain available. */ }
  });
}
