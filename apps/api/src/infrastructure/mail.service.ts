import { Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { env } from '../core/config';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * SMTP adapter (optional, SMTP_ENABLED). Content limited by NFR-H6: recipient, name, reference,
 * category only; the admin notification carries no applicant data at all.
 */
@Injectable()
export class MailService {
  private transport = env.SMTP_ENABLED
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
      })
    : null;

  get enabled() {
    return !!this.transport;
  }

  async send(to: string, subject: string, html: string, text: string) {
    if (!this.transport) throw new Error('SMTP disabled');
    await this.transport.sendMail({ from: env.SMTP_FROM, to, subject, html, text });
  }

  submissionReceived(lang: 'AR' | 'FR', name: string, reference: string, category: { ar: string; fr: string }) {
    const ar = lang === 'AR';
    const subject = ar ? `تم استلام طلبك — ${reference}` : `Votre demande a bien été reçue — ${reference}`;
    const lines = ar
      ? [`مرحبا ${name}،`, `تم استلام طلبك (${category.ar}).`, `رقم طلبك: ${reference}`, 'سيتواصل معك فريق AUBE DZ عبر وسيلة التواصل التي اخترتها.', 'لا ترد على هذا البريد بمعلومات شخصية حساسة.']
      : [`Bonjour ${name},`, `Votre demande (${category.fr}) a bien été reçue.`, `Votre référence : ${reference}`, "L'équipe AUBE DZ vous contactera par le moyen choisi.", "Merci de ne pas répondre à cet e-mail avec des informations sensibles."];
    return { subject, ...this.layout(ar, lines, reference) };
  }

  adminNewSubmission(reference: string, category: { ar: string; fr: string }, link: string) {
    const subject = `Nouvelle demande / طلب جديد — ${reference}`;
    const lines = [`طلب جديد (${category.ar}) — Nouvelle demande (${category.fr})`, `Référence : ${reference}`, link];
    return { subject, ...this.layout(false, lines, reference) };
  }

  private layout(rtl: boolean, lines: string[], reference: string) {
    const body = lines
      .map((l) => (l === reference || l.includes(reference) ? `<p style="margin:0 0 12px"><strong style="color:#2E2A7A">${esc(l)}</strong></p>` : `<p style="margin:0 0 12px">${esc(l)}</p>`))
      .join('');
    const html = `<!doctype html><html dir="${rtl ? 'rtl' : 'ltr'}"><body style="margin:0;background:#F4F5FA;font-family:Tahoma,Arial,sans-serif;color:#1B1846">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #DDDCEA;border-radius:14px;border-top:4px solid #00B894">
<tr><td style="padding:20px 28px;background:#1B1846;color:#fff;font-weight:800;font-size:20px;border-radius:10px 10px 0 0">AUBE DZ</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.7">${body}</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #DDDCEA;font-size:12px;color:#5B5C77">AUBE DZ INVEST PRO — Hussein Dey, Alger · contact@aube-dz.com</td></tr>
</table></td></tr></table></body></html>`;
    return { html, text: lines.join('\n') };
  }
}
