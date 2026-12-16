---
agent:
  instructions: Use this search API to find relevant content across this site with keywords or natural-language queries, instead of crawling individual pages. Results are returned in Markdown.
  endpoint: https://hepaid-docs.tobee.dev/.well-known/search?q={query}
  method: GET
  documentation: https://developers.cloudflare.com/ai-search/how-to/search-for-agents/
---

> ## Documentation Index
> Fetch the complete documentation index at: https://hepaid-docs.tobee.dev/llms.txt
> Use this file to discover all available pages before exploring further.

# Webhooks

> How HePaid tells your server what happened: adding an endpoint, checking the signature, retries and every event.

HePaid sends a signed `POST` to your server when something happens on your product: a payment succeeds, a wallet is
topped up, a transfer finishes. Use it to update your own records instead of polling.

## Add an endpoint

**1. Create it in the console**

In the [console](https://hepaid-console-dev-14573850302.europe-west1.run.app), open
**Products**, pick your product and go to **Webhooks**. Choose **Add endpoint**, then enter the
URL and the mode.

**2. Keep the signing secret**

The `whsec_…` secret is shown once, when the endpoint is created. Store it on your server. If
you lose it, use **Rotate secret**: you get a new one and the old one stops working at once.

**3. Send a test**

**Send test** delivers a `ping` event. The endpoint's **Deliveries** list shows each event, the
status your server answered with and a **Resend** button.

* **One mode each.** A test endpoint receives test events and a live endpoint receives live events.
* **Up to 5 per product**, across both modes, so staging and local development can each have their own.
* **Every event.** Every active endpoint of the product in that mode receives every event. You cannot subscribe to a
  subset, so answer `2xx` to the types you do not use.
* **Public HTTPS only.** `localhost` and private addresses are refused. To work locally, use a tunnel.
* **One secret each.** Check each delivery with the secret of the endpoint that received it.

## What HePaid sends

| Header | Value |
| - | - |
| `HePaid-Signature` | `t=1762011096,v1=5f8a…`. See [Check the signature](#check-the-signature). |
| `HePaid-Event-Id` | The event's `id`. Stays the same across retries. |
| `HePaid-Event-Type` | The event's `type`. |
| `Content-Type` | `application/json; charset=utf-8` |
| `User-Agent` | `HePaid-Webhooks/1.0` |

Every body has the same outer shape:

| Field | Meaning |
| - | - |
| `id` | The event's unique id. |
| `type` | The event, from the [event types](https://hepaid-docs.tobee.dev/webhooks/event-types.md). |
| `createdAt` | When the event happened, in ISO 8601. |
| `mode` | `Test` or `Live`. |
| `data` | What the event is about. Amounts are integers in minor units, as in the API. |

```json theme={null}
{
  "id": "01a197bc-0000-7000-8000-00000000000a",
  "type": "ping",
  "createdAt": "2026-11-01T15:31:36+00:00",
  "mode": "Test",
  "data": {
    "message": "Hello from HePaid",
    "endpointId": "01a197bc-0000-7000-8000-00000000000b"
  }
}
```

## Secure your endpoint

Anyone can send a request to a public URL, so treat each delivery as untrusted until you have checked it.

### Check the signature

Check the signature on every delivery before you trust the body. The header looks like this:

```text theme={null}
HePaid-Signature: t=<unix seconds>,v1=<signature>
```

1. Read `t` and `v1` from the header.
2. Compute the HMAC-SHA256 of `{t}.{raw body}` in lowercase hex. The key is the whole secret, including `whsec_`.
3. Compare the result with `v1` in constant time.
4. Reject the delivery if `t` is too old. HePaid does not enforce a window; 5 minutes is a sensible one. Every attempt
   gets a new `t`, so a late retry still passes.

> [!WARNING]
>
> Sign the raw bytes you received. Parsing the JSON and serializing it again changes the bytes,
> including the order of the properties, and the check fails.

```javascript Node.js theme={null}
import crypto from "node:crypto";
import express from "express";

function verifySignature(rawBody, header, secret, toleranceSeconds = 300) {
  const { t, v1 } = Object.fromEntries(header.split(",").map((part) => part.split("=")));
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${t}.`)
    .update(rawBody)
    .digest("hex");
  const matches =
    v1?.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
  return matches && Math.abs(Date.now() / 1000 - Number(t)) <= toleranceSeconds;
}

const app = express();

// express.raw keeps the exact bytes; express.json would lose them.
app.post("/webhooks/hepaid", express.raw({ type: "application/json" }), (req, res) => {
  if (
    !verifySignature(req.body, req.get("HePaid-Signature") ?? "", process.env.HEPAID_WEBHOOK_SECRET)
  ) {
    return res.sendStatus(400);
  }

  const event = JSON.parse(req.body);
  // Store event.id and skip it if you have seen it before, then act on event.type.
  res.sendStatus(200);
});
```

```python Python theme={null}
import hashlib
import hmac
import time


def verify_signature(raw_body: bytes, header: str, secret: str, tolerance_seconds: int = 300) -> bool:
    parts = dict(part.split("=", 1) for part in header.split(",") if "=" in part)
    t, v1 = parts.get("t", ""), parts.get("v1", "")
    if not t.isdigit():
        return False
    expected = hmac.new(secret.encode(), f"{t}.".encode() + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(v1, expected) and abs(time.time() - int(t)) <= tolerance_seconds
```

### Answer quickly

Answer with any `2xx` within 10 seconds, and do slow work after you answer. Anything else, or no answer, counts as a
failure, and HePaid tries again.

### Ignore duplicates

You can receive the same event more than once. Retries and resends keep the same `id`, so store the ids you have handled
and skip any repeat. That way nobody is credited twice.

### Confirm before you fulfil

Before you release goods or money, confirm the payment with [verify](https://hepaid-docs.tobee.dev/api-reference/transactions/verify-transaction.md), then
check `status` and `amountPaid`.

### Do not rely on order

A retry can arrive after a later event. When order matters, read the current state with the matching `GET` endpoint.

## Retries

HePaid makes up to 8 attempts in total over about 10 minutes, with the gap growing from 5 seconds to about 5 minutes. After
the last attempt the delivery is marked failed, and you can send it again with **Resend** in the endpoint's **Deliveries**
list.

## Event types

HePaid sends 17 event types, for payments, wallets, virtual accounts, transfers, refunds and subscriptions.
[Event types](https://hepaid-docs.tobee.dev/webhooks/event-types.md) says when each one is sent and shows a sample payload.

## Try it in test mode

* **Check your signature code:** use **Send test** on the endpoint.
* **See a real `wallet.credited`:** create a wallet with a test key, then pay its **Wema** number (bank code `035`) from
  Monnify's [Bank Simulator](https://websim.sdk.monnify.com/?#/bankingapp).


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.