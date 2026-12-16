import { createHmac, timingSafeEqual } from "node:crypto";
import { Router, raw } from "express";
import { z } from "zod";
import { query, testing } from "../db.js";
import { check, handle, label } from "../http.js";
export const hooks = Router();
hooks.get("/whatsapp", (req, res) => {
  const secret = process.env.WA_VERIFY_TOKEN;
  if (
    !secret ||
    req.query["hub.verify_token"] !== secret ||
    req.query["hub.mode"] !== "subscribe"
  )
    return res.sendStatus(403);
  res.type("text/plain").send(String(req.query["hub.challenge"]));
});
hooks.post(
  "/:provider",
  raw({ type: "application/json", limit: "256kb" }),
  handle(async (req, res) => {
    const wa = req.params.provider === "whatsapp";
    check(wa || req.params.provider === "missed-call");
    const secret = wa ? process.env.WA_APP_SECRET : process.env.CALL_SECRET;
    check(secret && Buffer.isBuffer(req.body));
    const signature = Buffer.from(req.get("X-Hub-Signature-256") || "");
    const expected = Buffer.from(
      "sha256=" + createHmac("sha256", secret).update(req.body).digest("hex"),
    );
    check(
      signature.length === expected.length &&
        timingSafeEqual(signature, expected),
    );
    const data = JSON.parse(req.body.toString());
    const messages = wa
      ? z
          .object({
            entry: z.array(
              z.object({
                changes: z.array(
                  z.object({
                    value: z.object({
                      metadata: z.object({ phone_number_id: label }),
                      messages: z
                        .array(
                          z.object({
                            id: label,
                            from: label,
                            text: z.object({ body: z.string() }).optional(),
                          }),
                        )
                        .optional(),
                    }),
                  }),
                ),
              }),
            ),
          })
          .parse(data)
          .entry.flatMap((e) =>
            e.changes.flatMap(({ value: v }) =>
              (v.messages || []).map((m) => ({
                id: m.id,
                account: v.metadata.phone_number_id,
                from: m.from,
                note: m.text?.body || "Attachment",
              })),
            ),
          )
      : [
          z
            .object({ id: label, account: label, from: label, note: label })
            .parse(data),
        ];
    const mapping = JSON.parse(
      (wa ? process.env.WA_ACCOUNTS : process.env.CALL_ACCOUNTS) || "{}",
    );
    for (const m of messages) {
      const slug = mapping[m.account];
      check(typeof slug === "string");
      const draft = {
        externalId: m.id,
        channel: wa ? "WhatsApp" : "Missed call",
        recipient: m.from,
        incoming: m.note,
        status: "Review",
        text: "Thank you for contacting us. When can we call you back?",
      };
      await query(
        `insert into operations(tenant_id,kind,data) select id,'draft',$2 from tenants where slug=$1 on conflict do nothing`,
        [slug, JSON.stringify(draft)],
      );
    }
    res.json({ ok: true });
  }),
);
// Claim approved drafts once. Ambiguous provider responses require manual reconciliation.
export async function deliver() {
  if (testing || process.env.ENABLE_SENDS !== "true") return;
  const accounts = JSON.parse(process.env.OUTBOUND_ACCOUNTS || "{}");
  for (const slug of Object.keys(accounts)) {
    const cfg = accounts[slug];
    const [draft] = await query(
      `update operations set data=data||'{"status":"Sending"}' where id=(select o.id from operations o join tenants t on t.id=o.tenant_id where t.slug=$1 and plan_status='active' and o.kind='draft' and data->>'status'='Queued' and data->>'approvedBy' is not null order by o.created_at for update of o skip locked limit 1) returning *`,
      [slug],
    );
    if (!draft) continue;
    let status = "Check delivery";
    try {
      const d = draft.data,
        mail = d.channel === "Email";
      const token = mail ? cfg.gmailToken : cfg.whatsappToken;
      check(token);
      const recipient = mail
        ? z.email().parse(d.recipient)
        : z
            .string()
            .regex(/^\+?\d{8,15}$/)
            .parse(d.recipient);
      const url = mail
        ? "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"
        : "https://graph.facebook.com/" +
          z
            .string()
            .regex(/^v\d+\.\d+$/)
            .parse(cfg.version) +
          "/" +
          z.string().regex(/^\d+$/).parse(cfg.phoneId) +
          "/messages";
      const body = mail
        ? {
            raw: Buffer.from(
              "To: " +
                recipient +
                "\r\nSubject: A1Ops update\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n" +
                d.text,
            ).toString("base64url"),
          }
        : {
            messaging_product: "whatsapp",
            to: recipient,
            type: "text",
            text: { body: d.text },
          };
      const result = await fetch(url, {
        method: "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          "Idempotency-Key": draft.id,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      if (result.ok) status = "Accepted";
    } catch {}
    await query(
      "update operations set data=data||$3::jsonb where tenant_id=$1 and id=$2",
      [draft.tenant_id, draft.id, JSON.stringify({ status })],
    );
  }
}
