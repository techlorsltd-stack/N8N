# SMS Platform

A Telnyx-powered bulk SMS platform — campaigns, delivery, a unified inbox and
keyword/rule automation. Think "Instantly, but for SMS". Built with **NestJS +
TypeScript**, **PostgreSQL** (core data) and **Redis/BullMQ** (queues), with an
**event-driven** core so the sending engine and the inbox engine scale and
evolve independently.

> Status: backend scaffold. The **delivery layer (Telnyx)** and the
> **compliance / event spine** are implemented end-to-end; campaign, inbox,
> automation and analytics layers have working core flows with room to deepen
> (see _Roadmap_).

## Architecture

Four layers, decoupled through an internal event bus. The outbound (Telnyx) and
inbound (inbox) engines never call each other — they only emit/consume events.

```
                 ┌─────────────────────────────────────────────┐
   REST API ───► │ Campaign │ Contacts │ Inbox │ Automation │ … │
                 └─────┬───────────────────┬───────────────┬────┘
                       │ enqueue            │ consume       │ consume
                 ┌─────▼──────┐       ┌─────▼───────────────▼────┐
                 │  Delivery  │ emit  │      Event Bus           │
                 │  (Telnyx)  ├──────►│  message.sent/delivered/ │
                 │  BullMQ    │       │  failed/received, opt_out │
                 └─────┬──────┘       └──────────────────────────┘
                       │ HTTP                       ▲ webhooks (DLR + inbound)
                 ┌─────▼──────┐                     │
                 │   Telnyx   │─────────────────────┘
                 └────────────┘
```

| Layer | Module | What it does |
|-------|--------|--------------|
| Campaign | `modules/campaigns` | Builder (single/drip/sequence), audience resolution, A/B variants, time-offset scheduling, launch → fan-out |
| Contacts | `modules/contacts` | Lead store with **phone-based dedup**, bulk import, `{{variable}}` personalization |
| Delivery | `modules/delivery` | **Telnyx adapter**, outbound queue + worker, retry + failure classification, number pooling, **DLR + inbound webhooks** |
| Inbox | `modules/inbox` | Threaded conversation per contact, status, assignment, labels, notes, SLA (first-response) |
| Automation | `modules/automation` | IF/THEN rules engine: auto-reply, routing, tagging, qualification |
| Compliance | `modules/compliance` | Global STOP/suppression list, opt-in/out, **guaranteed STOP/START handling** |
| Analytics | `modules/analytics` | Campaign performance, inbox metrics, contact engagement |
| Audit | `modules/audit` | Append-only audit trail of every send/reply/compliance action |

The **single source of truth** for delivery + conversation state is the
`messages` table; status flows `queued → sent → delivered | failed`, inbound
rows are `received`.

## Quick start

```bash
cp .env.example .env          # fill in TELNYX_API_KEY etc.
docker compose up -d          # Postgres + Redis
npm install
npm run migration:run         # create the schema
npm run start:dev             # http://localhost:3000  (Swagger at /docs)
```

### Send a test message
```bash
curl -X POST http://localhost:3000/api/messages \
  -H 'content-type: application/json' \
  -d '{"to":"+14155550123","body":"Hello from the SMS platform"}'
```

### Telnyx webhook
Point your Telnyx messaging profile's webhook at:
```
POST https://<your-host>/api/webhooks/telnyx
```
Set `TELNYX_PUBLIC_KEY` so inbound/DLR signatures are verified (Ed25519).

## Key API surface

| Area | Endpoints |
|------|-----------|
| Messages | `POST /api/messages`, `GET /api/messages/:id` |
| Contacts | `GET/POST /api/contacts`, `POST /api/contacts/import` |
| Campaigns | `GET/POST /api/campaigns`, `POST /api/campaigns/:id/launch`, `/pause` |
| Inbox | `GET /api/inbox/conversations`, `…/:id` (thread), `…/:id/reply`, `/status`, `/assign`, `/notes`, `/labels` |
| Automation | `GET/POST/PUT/DELETE /api/automation/rules` |
| Compliance | `GET /api/compliance/suppressions`, `POST /api/compliance/opt-out`, `/opt-in` |
| Analytics | `GET /api/analytics/campaigns/:id`, `/inbox`, `/contacts/:id` |
| Webhooks | `POST /api/webhooks/telnyx` |

### Example automation rule (auto-reply funnel)
```json
{
  "name": "YES advances funnel",
  "trigger": "message.received",
  "conditions": [{ "field": "keyword", "op": "equals", "value": "YES" }],
  "actions": [
    { "type": "reply", "body": "Great! Here is your link: ..." },
    { "type": "tag", "tag": "interested" },
    { "type": "set_status", "status": "pending" }
  ]
}
```
STOP/HELP/START are handled automatically by the compliance layer regardless of
configured rules.

## Configuration
All config is env-driven (`src/config/configuration.ts`); see `.env.example`.
Throttling knobs: `SMS_RATE_LIMIT_PER_SECOND`, `SMS_SEND_CONCURRENCY`,
`SMS_MAX_RETRIES`.

## Roadmap / not-yet-built
These are intentionally left as next steps on top of the scaffold:

- WebSocket/SSE push for the inbox UI (events are already emitted)
- Per-step sequence state machine with reply-aware branching
- Sending-window enforcement (timezone gating) — schema present, enforcement TBD
- Link shortening + click analytics, conversion correlation
- CRM sync (HubSpot/Salesforce) + outbound webhooks
- Skill/round-robin auto-assignment, sentiment + AI reply suggestions
- Spam-risk scoring, smart send-time optimization
- Frontend (campaign builder, inbox, dashboards, rule builder)
```

## Testing
```bash
npm run typecheck
npm test
```
