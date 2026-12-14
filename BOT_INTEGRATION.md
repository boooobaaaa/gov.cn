# Discord bot integration

The website already produces the data your bot will need. You can start with Discord webhooks today and move to a bot API later without changing the site's code — only the setting in **Admin → Immigration → Submissions**.

## Payloads

### Immigration application

```json
{
  "kind": "immigration_application",
  "version": 1,
  "type": "visa | residence | naturalization",
  "reference": "VSA-2026-K7Q2MZ",
  "submittedAt": "2026-12-14T07:30:00.000Z",
  "applicant": {
    "robloxUsername": "…", "robloxUserId": "…",
    "discordUsername": "…", "discordId": "…",
    "nationality": "…",

    "visaType": "L — Tourist Visa", "arrival": "2026-12-20", "stay": "7 days", "host": "…", "purpose": "…",

    "permitType": "Work", "visaRef": "…", "occupation": "…", "fastTrack": "AB12CD34", "reason": "…",

    "permitRef": "…", "residentSince": "…",
    "guarantorRoblox": "…", "guarantorDiscord": "…", "guarantorRelation": "…"
  },
  "quizScore": 4,
  "quizTotal": 4,
  "fastTrack": false
}
```

Only the fields for that application type are present. Reference prefixes: `VSA` (visa), `RSP` (residence permit), `NAT` (naturalization).

### Letter / petition

```json
{
  "kind": "petition",
  "version": 1,
  "reference": "LTR-2026-9PXA3D",
  "submittedAt": "…",
  "data": { "robloxUsername": "…", "discordUsername": "…", "category": "…", "department": "…", "subject": "…", "details": "…" }
}
```

## Mode 1 — Discord webhook (works now)

Each submission arrives as an embed:

- `title`: `"<Stage name> — <reference>"`
- `fields`: the applicant's answers, readable by staff
- `description`: the full payload in a ` ```json ` code block
- `footer.text`: the reference number

To process these with a bot later, listen for messages from the webhook in that channel and parse the JSON block in the embed's description:

```js
// discord.js v14
client.on('messageCreate', (msg) => {
  if (!msg.webhookId || msg.channelId !== APPLICATIONS_CHANNEL) return;
  const desc = msg.embeds[0]?.description || '';
  const m = desc.match(/```json\n([\s\S]+)\n```/);
  if (!m) return;
  const app = JSON.parse(m[1]);
  // store app, add Approve / Refuse buttons, DM the applicant, etc.
});
```

**Fast-Track Codes** can't be checked securely in the browser. The site only passes the code along; your bot (or an officer) must verify it against the codes your commanding officers issued.

## Mode 2 — Bot API (recommended once your bot has a web server)

Set **Bot API base URL** to something like `https://bot.example.com/api`. The site calls:

| Method | Path | Body / response |
|---|---|---|
| `POST` | `/applications` | Body: application payload. Return `200` with `{ "reference": "VSA-…" }` (optional; the site's own reference is used if omitted). |
| `GET` | `/applications/:reference` | Return `404` if unknown, otherwise the status object below. |
| `POST` | `/applications/:reference/withdraw` | Return `200` on success. |
| `POST` | `/petitions` | Body: petition payload. Return `200`. |

Status object:

```json
{
  "reference": "NAT-2026-ABC123",
  "type": "naturalization",
  "typeName": "Naturalization",
  "status": "Pending | Awaiting Guarantor | Interview Required | Approved | Refused | Withdrawn",
  "canWithdraw": true,
  "history": [
    { "status": "Received", "at": "2026-12-14T07:30:00Z" },
    { "status": "Interview Required", "at": "2026-12-15T18:00:00Z", "note": "Please book a slot." }
  ]
}
```

Your API must send CORS headers so the browser can call it:

```
Access-Control-Allow-Origin: https://<your-username>.github.io
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
```

and answer `OPTIONS` preflight requests with `204`.

### Suggested bot features

- Post each new application to a staff channel with **Approve / Refuse / Request info** buttons.
- DM the applicant using `discordId` when the status changes.
- For naturalization, DM the guarantor to confirm before staff review.
- On approval, give the Discord role (Resident / Citizen) and, through Roblox Open Cloud, the group rank.
- Rate-limit submissions per IP and per Discord ID to block spam.
