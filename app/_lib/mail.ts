import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { getDb } from './db';

/**
 * Email from Mizan (milestone 009: password reset). Sent through a Gmail account with an
 * App password (GMAIL_USER, GMAIL_APP_PASSWORD). Browser tests set MIZAN_MAIL_OUTBOX=database
 * instead, so emails are written to the `mail_outbox` collection and never leave the machine.
 * Never set MIZAN_MAIL_OUTBOX on the live site: nobody would receive any email.
 */
export type Mail = { to: string; subject: string; text: string; html: string };

const outboxMode = () => process.env.MIZAN_MAIL_OUTBOX === 'database';
function gmailAccount() {
  const user = process.env.GMAIL_USER?.trim();
  // Google shows App passwords in groups of four with spaces; the spaces are not part of it.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  return user && pass ? { user, pass } : null;
}

/** True when Mizan can send email, so "Forgot password?" can offer a reset link. */
export const canSendMail = () => outboxMode() || gmailAccount() !== null;

let transport: Transporter | undefined;
export async function sendMail(mail: Mail) {
  if (outboxMode()) {
    await getDb()
      .collection('mail_outbox')
      .insertOne({ ...mail, createdAt: new Date() });
    return;
  }
  const account = gmailAccount();
  if (!account)
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD are not set, so Mizan cannot send email.');
  transport ??= nodemailer.createTransport({ service: 'gmail', auth: account });
  await transport.sendMail({ from: { name: 'Mizan', address: account.user }, ...mail });
}

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!
  );

/** The password reset email. `url` is the one-time link Better Auth made; it works for one hour. */
export function resetPasswordMail(name: string, email: string, url: string): Mail {
  const greeting = name.trim() ? `Hi ${name.trim()},` : 'Hi,';
  return {
    to: email,
    subject: 'Reset your Mizan password',
    text: `${greeting}\n\nSomeone asked to reset the password of your Mizan account. To choose a new password, open this link (it works for 1 hour and only once):\n\n${url}\n\nIf this was not you, ignore this email. Your password stays the same.\n\nMizan`,
    html: `<p>${escapeHtml(greeting)}</p><p>Someone asked to reset the password of your Mizan account. To choose a new password, open this link. It works for 1 hour and only once.</p><p><a href="${escapeHtml(url)}">Choose a new password</a></p><p>If this was not you, ignore this email. Your password stays the same.</p><p>Mizan</p>`,
  };
}
