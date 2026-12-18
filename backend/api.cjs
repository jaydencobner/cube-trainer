"use strict";

const { activeMethods } = require("../public/trainers/catalogue.js");

// Keep rendering details and internal view arrays out of the public API.
const catalogue = activeMethods.map(({ id, title, trainers }) => ({
  id, title,
  trainers: trainers.map(({ id, title, summary, cases }) => ({
    id, title, summary, cases: cases.map(item => item.name),
  })),
}));

const routes = new Map([
  ["/api/v1/health", () => ({ status: "ok" })],
  ["/api/v1/methods", () => ({ methods: catalogue })],
]);

module.exports = routes;
