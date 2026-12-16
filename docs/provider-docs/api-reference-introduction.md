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

# API reference

> Base URLs, authentication, the response envelope, idempotency, errors, rate limits and amounts: what every endpoint has in common.

The HePaid API is a JSON API over HTTPS. Requests and responses use camelCase property names, enums are PascalCase
strings (`Pending`, `Succeeded`, `Test`), timestamps are ISO 8601 with an offset, and every amount is an integer in
minor units.

## Base URLs

| Environment | Base URL | Status |
| - | - | - |
| Test | `https://hepaid-be-dev-14573850302.europe-west1.run.app/v1` | Available |
| Production | `https://api.hepaid.com/v1` | Not deployed yet |
| Staging | `https://api.staging.hepaid.com/v1` | Not deployed yet |

Use Test with `hp_test_…` keys. Production and staging are not deployed yet, so requests to them fail.

## Authentication

Send your API key as a bearer token on every request:

```http theme={null}
Authorization: Bearer hp_test_sk_8fK2…
```

Keys are created in the console under **Products → API keys** and shown once. They look like
`hp_{test|live}_{sk|pk}_…`, so a glance tells you the mode and the kind:

| Kind | Prefix | Where it lives | What it can do |
| - | - | - | - |
| Secret | `hp_test_sk_`, `hp_live_sk_` | Your server only | Everything: create transactions, refunds, plans and subscriptions, verify, cancel. |
| Public | `hp_test_pk_`, `hp_live_pk_` | May be shipped to a browser or app | Reads only: `GET /product`, `GET /transactions/{reference}`, `GET /refunds/{id}`, `GET /plans`, `GET /subscriptions/{reference}`. |

A secret endpoint called with a public key answers `403 secret_key_required`. A missing, malformed or revoked key, or
a key of a disabled product, answers `401 unauthorized`.

**Rolling a key** issues a replacement and keeps the old key working for 24 hours. **Revoking** stops it immediately.

## Modes

The key decides the mode. Everything a test key creates is test data: test transactions, test plans, test
subscriptions, test webhooks. Test payments run on the gateways' sandboxes, so the whole flow can be exercised
without moving money. A live key never sees test data and the other way round.

## The response envelope

Every response, success or failure, has the same three fields:

```json theme={null}
{
  "success": true,
  "data": { "...": "the result" },
  "error": null
}
```

```json theme={null}
{
  "success": false,
  "data": null,
  "error": {
    "code": "not_found",
    "message": "No transaction with reference 'order_1042'.",
    "details": null
  }
}
```

Branch on `error.code`: it is stable. `error.message` is for people and may be reworded. `error.details` carries extra
information when there is any; for `validation_failed` it is a map of field name to messages.

## Idempotency

Every write (`POST`, `PUT`, `PATCH` or `DELETE`) made with an API key must carry an `Idempotency-Key` header: any unique string up to 255 characters, such
as a UUID or `create-order_1042`. HePaid stores the response of the first request with a key and returns it for every
repeat, so a retry after a timeout can never create a second payment or a second refund.

| Situation | Response |
| - | - |
| First request with the key | Runs normally. |
| Same key, same request, again | The stored response, with the header `Idempotent-Replayed: true`. |
| Same key, different body or path | `422 idempotency_key_reused`. Pick a new key for a new operation. |
| Same key while the first request is still running | `409 idempotency_in_progress`. Wait and retry with the same key. |
| No header on a write | `400 idempotency_key_required`. |

A request that fails on HePaid's side (`5xx`) releases the key, so the same key can be retried. A refused request (`4xx`)
is stored like any other, so a corrected request needs a new key. Keys are scoped to your organization and mode, not to a
product, and they do not expire, so use each one for a single operation. For `verify`, use a fresh key per call: a repeated key returns the stored result without asking the
gateway again.

## Errors

HTTP status tells you the class of problem; `error.code` tells you which one.

| Status | Code | Meaning |
| - | - | - |
| 400 | `validation_failed` | A field is missing or wrong. `error.details` lists the fields. |
| 400 | `idempotency_key_required` | A `POST` without an `Idempotency-Key` header. |
| 401 | `unauthorized` | No usable API key. |
| 403 | `secret_key_required` | A public key on an endpoint that needs the secret key. |
| 404 | `not_found` | No such reference or id in this product and mode. |
| 409 | `duplicate_reference` | A transaction, subscription, virtual account, transfer, wallet, wallet credit or payment request with this reference already exists. |
| 409 | `customer_has_wallet` | The customer already has an open wallet in this currency. |
| 409 | `wallet_in_progress` | A wallet with this reference is still being created. Retry in a minute. |
| 409 | `duplicate_plan` | A plan with this code already exists. |
| 409 | `idempotency_in_progress` | The first request with this key is still running. |
| 422 | `idempotency_key_reused` | This key was already used with a different request. |
| 422 | `product_disabled` | The product is switched off in the console. |
| 422 | `no_gateway_available` | No gateway account can take this currency in this mode. |
| 422 | `not_refundable` | Only successful payments can be refunded. |
| 422 | `invalid_refund_amount` | More than what is still refundable. The message says how much is. |
| 422 | `refund_not_supported_for_split` | The payment settled straight to your bank through a split and cannot be refunded through HePaid. |
| 422 | `refund_not_supported_for_wallet` | Wallet top-ups cannot be refunded; withdraw from the wallet instead. |
| 422 | `plan_inactive` | The plan has been retired. |
| 422 | `already_canceled` | The subscription is already canceled. |
| 422 | `identity_required` | The gateway needs the customer's BVN or NIN to reserve a virtual account. |
| 422 | `gateway_refused` | The gateway would not reserve the virtual account or wallet funding account; the message carries its reason (a BVN it could not verify, for example). |
| 422 | `virtual_accounts_not_available_for_split` | Direct-split organizations cannot reserve virtual accounts. |
| 422 | `virtual_account_not_active` | Only an active virtual account can be updated or deallocated. |
| 422 | `transfers_not_available` | The organization settles by direct split and holds no balance to send from. |
| 422 | `insufficient_balance` | The transfer or batch, plus HePaid's fee on it, exceeds the available balance (or the source wallet's). The message says how much is available and what the fee is. |
| 422 | `wallets_not_available` | The organization settles by direct split and cannot hold customers' balances. |
| 422 | `wallet_not_found` | No wallet with that reference (`sourceWallet`, or the wallet to credit) in this product and mode. |
| 422 | `wallet_not_active` | The wallet is not active: it failed, or it is closed and cannot be updated or closed again. |
| 422 | `wallet_not_empty` | A wallet can be closed only with a zero balance and no withdrawal in flight. |
| 422 | `currency_mismatch` | The transfer's or credit's currency is not the wallet's. |
| 422 | `wallet_controlled_by_person` | The customer accepted this wallet in the HePaid app, so only they can withdraw from it. You can still credit it. |
| 422 | `payer_not_found` | No HePaid account uses the phone number of the payment request. |
| 422 | `wallet_payments_not_available` | The organization settles by direct split; payments from HePaid wallets need a balance held by HePaid. |
| 422 | `mode_not_available` | The HePaid app runs in the other mode on this environment; use a key of that mode. |
| 422 | `request_not_pending` | The payment request was already paid, declined, expired or canceled. |
| 422 | `invalid_recipient` | The name enquiry found no account for that bank code and number. |
| 422 | `batch_too_large` | More transfers or wallet credits than a batch may hold. |
| 429 | `rate_limited` | Too many requests. See below. |
| 500 | `internal_error` | HePaid's fault. Retry with the same `Idempotency-Key`. |
| 502 | `gateway_unavailable` | No gateway could take the payment, or the gateway could not be reached for a verify. Try again shortly. |

Each endpoint page lists the codes it can return, with the exact envelope.

## Rate limits

Each API key gets 300 requests per minute, refilled continuously. Over the limit the API answers
`429 rate_limited` with the usual envelope. Spread polling out, and prefer webhooks to polling.

## Amounts, currencies and time

> [!NOTE]
>
> Every amount is an integer in **minor units**: kobo for NGN, cents for USD. `500000` is ₦5,000.00. There are no decimals anywhere in the API.

A transaction amount is between 100 and 10,000,000,000 minor units. Supported currency codes are `NGN`, `USD`, `GHS`,
`KES` and `ZAR`; which ones you can actually charge depends on the gateway accounts set up for your organization, and
an unsupported one answers `422 no_gateway_available`.

Timestamps are ISO 8601 with an offset, always UTC: `2026-10-14T09:30:00+00:00`.

## Try it from these pages

Every endpoint page has a playground. Paste a **test** secret key into the authorization field, edit the example and
send: the request goes straight from your browser to the API, and the real response comes back. Nothing is proxied
through the documentation site. Use test keys only; a live key would move real money.


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.