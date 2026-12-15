"use strict";

const nodemailer = require("nodemailer");

function createMailer() {
  const { SMTP_URL, MAIL_FROM, NODE_ENV } = process.env;
  if (!SMTP_URL) {
    if (NODE_ENV === "production") throw new Error("Configure SMTP_URL and MAIL_FROM");
    return async ({ subject, url }) => console.log("[Local email only] " + subject + "\n" + url);
  }
  if (!MAIL_FROM) throw new Error("Configure MAIL_FROM");
  const transport = nodemailer.createTransport(SMTP_URL);
  return ({ to, subject, url }) => transport.sendMail({
    from: MAIL_FROM, to, subject,
    text: subject + "\n\n" + url + "\n\nThis link expires in 30 minutes. Ignore it if you did not request it.",
  });
}
module.exports = { createMailer };
