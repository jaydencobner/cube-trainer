"use strict";

// Preserve bookmarks from the original single-page site.
if (params.has("trainer")) location.replace("trainer.html" + location.search);
else if (params.has("method")) location.replace("method.html" + location.search);
else {
  byId("menu").hidden = false;
  for (const item of methods) link("methods", "method.html?method=" + item.id, item.title);
}
