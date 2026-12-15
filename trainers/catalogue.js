"use strict";

// The browser loads the method scripts before this file, including on file://.
const methods = [
  typeof module === "undefined" ? fourLLL : require("./4lll.js"),
];

if (typeof module !== "undefined") module.exports = methods;
