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

# Quickstart

> Take a test payment end to end: create a key, create a transaction, pay on the hosted checkout, confirm it.

By the end of this page you will have taken a ₦5,000 test payment through the hosted checkout and read its result
back from the API. Nothing here touches real money: a test key routes to the gateways' sandboxes.

**1. Create a test secret key**

In the [console](https://hepaid-console-dev-14573850302.europe-west1.run.app), open **Products**, pick your product and go to **API keys**. Create a key
with mode **Test** and kind **Secret**. The full key (`hp_test_sk_…`) is shown once; store it as an environment
variable on your server.

> [!WARNING]
>
> Secret keys can create payments and refunds. Never put one in a browser, a mobile app or a public repository. If a
> key leaks, roll it in the console: the old key keeps working for 24 hours while you switch.

**2. Check the key works**

`GET /v1/product` tells you what the key belongs to. It is the simplest call in the API and a good smoke test.

```bash cURL theme={null}
curl https://hepaid-be-dev-14573850302.europe-west1.run.app/v1/product \
  -H "Authorization: Bearer $HEPAID_SECRET_KEY"
```

```json Response theme={null}
{
  "success": true,
  "data": {
    "productId": "0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02",
    "productName": "Acme Shop",
    "organizationId": "0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01",
    "organizationName": "Acme Stores",
    "mode": "Test",
    "keyKind": "Secret"
  },
  "error": null
}
```

Every response has this shape: `success`, `data` and `error`. On failure `success` is `false` and `error.code` is a
stable string you can branch on. See [errors](https://hepaid-docs.tobee.dev/api-reference/introduction.md#errors).

**3. Create a transaction**

A transaction is one payment. Give it your own `reference` (an order number works well), the amount in minor units
and the customer's email. Writes also need an `Idempotency-Key` header: a unique value per operation that makes
retries safe.

```bash cURL theme={null}
curl -X POST https://hepaid-be-dev-14573850302.europe-west1.run.app/v1/transactions \
  -H "Authorization: Bearer $HEPAID_SECRET_KEY" \
  -H "Idempotency-Key: create-order_1042" \
  -H "Content-Type: application/json" \
  -d '{
    "reference": "order_1042",
    "amount": 500000,
    "currency": "NGN",
    "customer": { "email": "ada@example.com", "name": "Ada Obi" },
    "description": "Order #1042",
    "callbackUrl": "https://shop.example.com/orders/1042/complete",
    "metadata": { "orderId": "1042" }
  }'
```

The response is the new transaction, `Pending`, with a `checkoutUrl`:

```json Response (abridged) theme={null}
{
  "success": true,
  "data": {
    "reference": "order_1042",
    "status": "Pending",
    "amount": 500000,
    "currency": "NGN",
    "checkoutUrl": "https://hepaid-checkout-dev-14573850302.europe-west1.run.app/pay/ck_7f3a9c2e4b1d8e6f0a2c4e6f8a1b3c5d",
    "createdAt": "2026-10-14T09:30:00+00:00"
  },
  "error": null
}
```

> [!NOTE]
>
> Every amount is an integer in **minor units**: kobo for NGN, cents for USD. `500000` is ₦5,000.00. There are no decimals anywhere in the API.

**4. Pay on the hosted checkout**

Open `checkoutUrl` in a browser. The hosted checkout shows your product's name and the amount (with HePaid's fee as its
own line when your product has the customer pay it), then hands the customer to the gateway. In test mode that is the gateway's sandbox: use its test card to pay, decline or abandon.

When the customer finishes, HePaid sends them to your `callbackUrl` with `?reference=order_1042&status=Succeeded`.
Treat the redirect as a hint, not a result: a customer can close the tab, and a bank transfer can land minutes later.

**5. Confirm the outcome**

Two ways, and production integrations use both.

**Ask the API.** `POST /v1/transactions/{reference}/verify` makes HePaid re-query the gateway, apply the result and
return the transaction. Call it when the customer lands on your `callbackUrl`.

```bash cURL theme={null}
curl -X POST https://hepaid-be-dev-14573850302.europe-west1.run.app/v1/transactions/order_1042/verify \
  -H "Authorization: Bearer $HEPAID_SECRET_KEY" \
  -H "Idempotency-Key: $(uuidgen)"
```

Check `data.status` is `Succeeded` and `data.amountPaid` is the amount you asked for before you fulfil the order.

**Listen for the webhook.** Add an endpoint under **Products → Webhooks** in the console. HePaid POSTs a
`payment.succeeded` or `payment.failed` event to it, signed with the endpoint's secret in the `HePaid-Signature`
header, and makes up to 8 attempts over about 10 minutes if you do not answer with a 2xx. Webhooks catch the outcomes a
redirect misses. [Webhooks](https://hepaid-docs.tobee.dev/webhooks.md) shows how to check the signature and lists every event.

**6. Go live**

Production is not deployed yet, so this step comes later. When it is, create a **Live** secret key, put it in your
production environment and add a live webhook endpoint. The code does
not change: the key picks the mode. Live payments need a live gateway account on your organization, which the HePaid
team sets up with you.

## Next

> [card] [API reference](https://hepaid-docs.tobee.dev/api-reference/introduction.md)
>
> Authentication, idempotency, errors and every endpoint, with a playground.

> [card] [Refund a payment](https://hepaid-docs.tobee.dev/api-reference/refunds/create-refund.md)
>
> Part or all of a successful payment, confirmed by webhook.

> [card] [Start a subscription](https://hepaid-docs.tobee.dev/api-reference/subscriptions/create-subscription.md)
>
> Create a plan, sign the customer up through checkout, let HePaid renew it.

> [card] [Try it in the browser](https://hepaid-docs.tobee.dev/api-reference/transactions/create-transaction.md)
>
> Every endpoint page has a playground that sends real requests with your test key.


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.