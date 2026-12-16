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

# Event types

> Every webhook HePaid sends: when it fires, what it carries and a sample payload.

HePaid sends an event to your [webhook endpoint](https://hepaid-docs.tobee.dev/webhooks.md) when something happens on your product. This page lists every
event, when it is sent and what it carries.

## Event structure

Every event has the same outer shape. `type` says which event it is and `data` holds the details.

```json theme={null}
{
  "id": "01a197bc-0000-7000-8000-000000000001",
  "type": "wallet.credited",
  "createdAt": "2026-11-01T15:31:36+00:00",
  "mode": "Test",
  "data": {}
}
```

Amounts are integers in minor units: `500000` is ₦5,000.00. Use `id` to ignore duplicates, and do not rely on the order
of properties or of events.

## Supported event types

| Event | Sent when | `data` |
| - | - | - |
| `payment.succeeded` | A payment succeeded. | The transaction |
| `payment.failed` | A payment failed or was abandoned. | The transaction |
| `wallet.credited` | A bank transfer topped up a wallet. | `{ transaction, wallet }` |
| `wallet.linked` | The customer accepted the wallet in the HePaid app. | The wallet |
| `wallet.link_declined` | The customer said the wallet is not theirs. | The wallet |
| `wallet.unlinked` | The customer deleted their HePaid account; the wallet is yours again. | The wallet |
| `invitation.accepted` | Someone you [invited](https://hepaid-docs.tobee.dev/api-reference/people/create-invitation.md) accepted the invitation. | The invitation |
| `invitation.completed` | Their identity is verified and your wallet for them is open. | The invitation, with the wallet and their account numbers |
| `invitation.declined` | They declined the invitation. | The invitation |
| `invitation.expired` | The invitation's code ran out before they accepted. | The invitation |
| `invitation.ended` | Someone who accepted deleted their HePaid account. | The invitation |
| `virtual_account.credited` | A bank transfer reached a virtual account. | `{ transaction, virtualAccount }` |
| `transfer.succeeded` | The bank confirmed a transfer. | The transfer |
| `transfer.failed` | A transfer was not sent, or came straight back. | The transfer |
| `transfer.reversed` | The receiving bank sent back a transfer. | The transfer |
| `transfer_batch.completed` | Every transfer in a batch has finished, or the batch was refused. | The batch |
| `refund.succeeded` | A refund went through. | `{ refund, transaction }` |
| `refund.failed` | A refund failed. | `{ refund, transaction }` |
| `subscription.activated` | A subscription's first payment succeeded. | `{ subscription, reason }` |
| `subscription.charged` | A renewal payment succeeded. | `{ subscription, reason }` |
| `subscription.past_due` | A renewal payment failed and will be retried. | `{ subscription, reason }` |
| `subscription.canceled` | A subscription ended. | `{ subscription, reason }` |
| `ping` | You chose **Send test** in the console. | `{ message, endpointId }` |

## Sample payloads

Open the sample under an event to see the full payload it sends.

### Payments

Both payment events carry the [transaction](https://hepaid-docs.tobee.dev/api-reference/transactions/get-transaction.md).

#### `payment.succeeded`

The payment succeeded, and `status` is `Succeeded`. Check that `amountPaid` is what you expected before you fulfil the
order. A wallet top-up sends `wallet.credited` and a virtual account credit sends `virtual_account.credited` instead.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "payment.succeeded",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000002",
>     "reference": "order_1042",
>     "mode": "Test",
>     "status": "Succeeded",
>     "amount": 500000,
>     "currency": "NGN",
>     "amountPaid": 500000,
>     "amountRefunded": 0,
>     "fee": 7500,
>     "feeBearer": "Organization",
>     "amountDue": 500000,
>     "customer": {
>       "email": "ada@example.com",
>       "name": "Ada Obi"
>     },
>     "description": "Order 1042",
>     "metadata": null,
>     "checkoutUrl": null,
>     "paymentMethod": "Card",
>     "gateway": "monnify",
>     "paidAt": "2026-11-01T15:31:35+00:00",
>     "failureReason": null,
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "subscriptionId": null,
>     "source": "Checkout",
>     "virtualAccountId": null,
>     "walletId": null,
>     "createdAt": "2026-11-01T15:30:02+00:00",
>     "sender": null,
>     "feePaidBy": null
>   }
> }
> ```

#### `payment.failed`

The payment did not go through. `status` is `Failed`, or `Abandoned` when the customer did not complete it, and
`failureReason` says why. A declined [payment request](https://hepaid-docs.tobee.dev/api-reference/payment-requests/create-payment-request.md) sends
this too.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "payment.failed",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000002",
>     "reference": "order_1042",
>     "mode": "Test",
>     "status": "Failed",
>     "amount": 500000,
>     "currency": "NGN",
>     "amountPaid": 0,
>     "amountRefunded": 0,
>     "fee": 0,
>     "feeBearer": "Organization",
>     "amountDue": 500000,
>     "customer": {
>       "email": "ada@example.com",
>       "name": "Ada Obi"
>     },
>     "description": "Order 1042",
>     "metadata": null,
>     "checkoutUrl": null,
>     "paymentMethod": null,
>     "gateway": "monnify",
>     "paidAt": null,
>     "failureReason": "Gateway status: FAILED",
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "subscriptionId": null,
>     "source": "Checkout",
>     "virtualAccountId": null,
>     "walletId": null,
>     "createdAt": "2026-11-01T15:30:02+00:00",
>     "sender": null,
>     "feePaidBy": null
>   }
> }
> ```

### Wallets

#### `wallet.credited`

A bank transfer reached a wallet's funding account and topped the wallet up.

* `wallet.balance` already includes the credit.
* The amount added to the wallet is `transaction.amountPaid` minus `transaction.fee` when `transaction.feePaidBy` is `Recipient`.
  When it is `Organization`, the whole amount was added and the fee came off your balance.
* `transaction.sender` says who sent the money. See [Who sent the money](#who-sent-the-money).

This event is only for bank transfers. Two other movements change a wallet's balance without a webhook:

* **A credit from your balance** (`POST /v1/wallets/{wallet}/credits` or a batch). The response is your confirmation.
* **A move in the HePaid app.** A customer who linked the wallet can move money to or from their other HePaid wallets.
  These appear as `MoveIn` and `MoveOut` on the [wallet's statement](https://hepaid-docs.tobee.dev/api-reference/wallets/list-wallet-transactions.md).

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "wallet.credited",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "transaction": {
>       "id": "01a197bc-0000-7000-8000-000000000002",
>       "reference": "va-MNFY-97-20261101163134-000033",
>       "mode": "Test",
>       "status": "Succeeded",
>       "amount": 2300000,
>       "currency": "NGN",
>       "amountPaid": 2300000,
>       "amountRefunded": 0,
>       "fee": 46000,
>       "feeBearer": "Organization",
>       "amountDue": 2300000,
>       "customer": {
>         "email": "ada@example.com",
>         "name": "Ada Obi"
>       },
>       "description": "Top-up of wallet wallet_user_42",
>       "metadata": null,
>       "checkoutUrl": null,
>       "paymentMethod": "BankTransfer",
>       "gateway": "monnify",
>       "paidAt": "2026-11-01T15:31:35+00:00",
>       "failureReason": null,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "subscriptionId": null,
>       "source": "VirtualAccount",
>       "virtualAccountId": "01a197bc-0000-7000-8000-000000000005",
>       "walletId": "01a197bc-0000-7000-8000-000000000006",
>       "createdAt": "2026-11-01T15:31:35+00:00",
>       "sender": {
>         "accountName": "BOLA ADE",
>         "accountNumber": "0123456789",
>         "bankCode": "057",
>         "sessionId": "090405261101163134000000000033"
>       },
>       "feePaidBy": "Recipient"
>     },
>     "wallet": {
>       "id": "01a197bc-0000-7000-8000-000000000006",
>       "reference": "wallet_user_42",
>       "mode": "Test",
>       "status": "Active",
>       "currency": "NGN",
>       "customer": {
>         "id": "01a197bc-0000-7000-8000-000000000007",
>         "email": "ada@example.com",
>         "name": "Ada Obi",
>         "externalId": "user_42",
>         "phone": "+2348031234567"
>       },
>       "fundingAccount": {
>         "accountName": "Ada Obi",
>         "accounts": [
>           {
>             "bankCode": "035",
>             "bankName": "Wema bank",
>             "accountNumber": "0012345678",
>             "accountName": "Ada Obi"
>           },
>           {
>             "bankCode": "232",
>             "bankName": "Sterling bank",
>             "accountNumber": "2212345678",
>             "accountName": "Ada Obi"
>           }
>         ],
>         "identityType": "Bvn",
>         "gateway": "monnify"
>       },
>       "balance": {
>         "available": 2254000,
>         "inTransit": 0
>       },
>       "metadata": null,
>       "failureReason": null,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "createdAt": "2026-11-01T15:31:00+00:00",
>       "closedAt": null,
>       "link": null,
>       "topUpFeePayer": "Recipient"
>     }
>   }
> }
> ```

#### `wallet.linked`

The customer accepted the wallet in the HePaid app, and `link.status` is `Active`. From now on only they can withdraw
from it; you can still credit it.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "wallet.linked",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000006",
>     "reference": "wallet_user_42",
>     "mode": "Test",
>     "status": "Active",
>     "currency": "NGN",
>     "customer": {
>       "id": "01a197bc-0000-7000-8000-000000000007",
>       "email": "ada@example.com",
>       "name": "Ada Obi",
>       "externalId": "user_42",
>       "phone": "+2348031234567"
>     },
>     "fundingAccount": {
>       "accountName": "Ada Obi",
>       "accounts": [
>         {
>           "bankCode": "035",
>           "bankName": "Wema bank",
>           "accountNumber": "0012345678",
>           "accountName": "Ada Obi"
>         },
>         {
>           "bankCode": "232",
>           "bankName": "Sterling bank",
>           "accountNumber": "2212345678",
>           "accountName": "Ada Obi"
>         }
>       ],
>       "identityType": "Bvn",
>       "gateway": "monnify"
>     },
>     "balance": {
>       "available": 0,
>       "inTransit": 0
>     },
>     "metadata": null,
>     "failureReason": null,
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T15:31:00+00:00",
>     "closedAt": null,
>     "link": {
>       "status": "Active",
>       "createdAt": "2026-11-01T15:31:00+00:00",
>       "decidedAt": "2026-11-01T15:40:00+00:00"
>     },
>     "topUpFeePayer": "Recipient"
>   }
> }
> ```

#### `wallet.link_declined`

The customer said the wallet is not theirs, and `link.status` is `Declined`. It is not offered to them again.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "wallet.link_declined",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000006",
>     "reference": "wallet_user_42",
>     "mode": "Test",
>     "status": "Active",
>     "currency": "NGN",
>     "customer": {
>       "id": "01a197bc-0000-7000-8000-000000000007",
>       "email": "ada@example.com",
>       "name": "Ada Obi",
>       "externalId": "user_42",
>       "phone": "+2348031234567"
>     },
>     "fundingAccount": {
>       "accountName": "Ada Obi",
>       "accounts": [
>         {
>           "bankCode": "035",
>           "bankName": "Wema bank",
>           "accountNumber": "0012345678",
>           "accountName": "Ada Obi"
>         },
>         {
>           "bankCode": "232",
>           "bankName": "Sterling bank",
>           "accountNumber": "2212345678",
>           "accountName": "Ada Obi"
>         }
>       ],
>       "identityType": "Bvn",
>       "gateway": "monnify"
>     },
>     "balance": {
>       "available": 0,
>       "inTransit": 0
>     },
>     "metadata": null,
>     "failureReason": null,
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T15:31:00+00:00",
>     "closedAt": null,
>     "link": {
>       "status": "Declined",
>       "createdAt": "2026-11-01T15:31:00+00:00",
>       "decidedAt": "2026-11-01T15:40:00+00:00"
>     },
>     "topUpFeePayer": "Recipient"
>   }
> }
> ```

#### `wallet.unlinked`

The customer deleted their HePaid account, and `link.status` is `Ended`. The wallet stays open with its balance, and you can
withdraw from it again with `sourceWallet`. It is not offered to a new HePaid account.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "wallet.unlinked",
>   "createdAt": "2026-12-03T09:12:05+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000006",
>     "reference": "wallet_user_42",
>     "mode": "Test",
>     "status": "Active",
>     "currency": "NGN",
>     "customer": {
>       "id": "01a197bc-0000-7000-8000-000000000007",
>       "email": "ada@example.com",
>       "name": "Ada Obi",
>       "externalId": "user_42",
>       "phone": "+2348031234567"
>     },
>     "fundingAccount": {
>       "accountName": "Ada Obi",
>       "accounts": [
>         {
>           "bankCode": "035",
>           "bankName": "Wema bank",
>           "accountNumber": "0012345678",
>           "accountName": "Ada Obi"
>         },
>         {
>           "bankCode": "232",
>           "bankName": "Sterling bank",
>           "accountNumber": "2212345678",
>           "accountName": "Ada Obi"
>         }
>       ],
>       "identityType": "Bvn",
>       "gateway": "monnify"
>     },
>     "balance": {
>       "available": 0,
>       "inTransit": 0
>     },
>     "metadata": null,
>     "failureReason": null,
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T15:31:00+00:00",
>     "closedAt": null,
>     "link": {
>       "status": "Ended",
>       "createdAt": "2026-11-01T15:31:00+00:00",
>       "decidedAt": "2026-12-03T09:12:00+00:00"
>     },
>     "topUpFeePayer": "Recipient"
>   }
> }
> ```

### Invitations

Every invitation event carries the [invitation](https://hepaid-docs.tobee.dev/api-reference/people/get-invitation.md).

#### `invitation.accepted`

The person accepted your invitation, and `status` is `Accepted`: in the app with the emailed code, or with a tap when it
went to their account's verified email. Your wallet for them opens once their NIN and BVN are verified; no action is needed.

#### `invitation.completed`

The person's NIN and BVN are verified and a wallet of yours opened for them, linked to their HePaid account: `status` is
`Completed`. `wallet` is that wallet: pay into it with [Pay someone's HePaid wallet](https://hepaid-docs.tobee.dev/api-reference/people/credit-person.md),
naming them by the invitation's reference. If you invited them before and the wallet that invitation opened is still
open, it is that same wallet, with the same account numbers. `account.accounts` lists the account numbers of their own
HePaid wallet.

Compare `account.name`, the name verified with their NIN and BVN, with your own records before you pay.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "invitation.completed",
>   "createdAt": "2026-11-19T12:30:00+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "0192e0a1-0b6c-7a10-8000-0a1b2c3d4e17",
>     "reference": "employee_ada",
>     "mode": "Test",
>     "email": "ada.obi@example.com",
>     "firstName": "Ada",
>     "lastName": "Obi",
>     "status": "Completed",
>     "wallet": {
>       "id": "0192e0a1-0b6c-7a10-8000-0a1b2c3d4e19",
>       "reference": "inv-0192e0a10b6c7a1080000a1b2c3d4e17",
>       "accounts": [
>         {
>           "bankCode": "035",
>           "bankName": "Wema Bank",
>           "accountNumber": "7012345690",
>           "accountName": "Ada Obi"
>         }
>       ]
>     },
>     "account": {
>       "name": "Ada Obi",
>       "accounts": [
>         {
>           "bankCode": "035",
>           "bankName": "Wema Bank",
>           "accountNumber": "7012345678",
>           "accountName": "Ada Obi"
>         }
>       ]
>     },
>     "metadata": {
>       "employeeId": "EMP-042"
>     },
>     "sendCount": 1,
>     "createdAt": "2026-11-19T09:30:00+00:00",
>     "expiresAt": null,
>     "lastSentAt": "2026-11-19T09:30:00+00:00",
>     "acceptedAt": "2026-11-19T10:30:00+00:00",
>     "declinedAt": null,
>     "completedAt": "2026-11-19T12:30:00+00:00",
>     "endedAt": null
>   }
> }
> ```

#### `invitation.declined`

The person declined the invitation, and `status` is `Declined`. They can decline only before accepting, since accepting
is final. Declining is final too: invite them again under a new reference if they change their mind.

#### `invitation.expired`

The code ran out (after 7 days) before the person accepted, and `status` is `Expired`.
[Send it again](https://hepaid-docs.tobee.dev/api-reference/people/resend-invitation.md) to email a new code and give it another 7 days.

#### `invitation.ended`

The person deleted their HePaid account, and `status` is `Ended`. Stop paying them and ask them for new payment details.
Your wallet for them stays open, with whatever it holds: close it with the wallets API.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "invitation.ended",
>   "createdAt": "2027-01-05T08:00:00+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "0192e0a1-0b6c-7a10-8000-0a1b2c3d4e17",
>     "reference": "employee_ada",
>     "mode": "Test",
>     "email": "ada.obi@example.com",
>     "firstName": "Ada",
>     "lastName": "Obi",
>     "status": "Ended",
>     "wallet": null,
>     "account": null,
>     "metadata": {
>       "employeeId": "EMP-042"
>     },
>     "sendCount": 1,
>     "createdAt": "2026-11-19T09:30:00+00:00",
>     "expiresAt": null,
>     "lastSentAt": "2026-11-19T09:30:00+00:00",
>     "acceptedAt": "2026-11-19T10:30:00+00:00",
>     "declinedAt": null,
>     "completedAt": "2026-11-19T12:30:00+00:00",
>     "endedAt": "2027-01-05T08:00:00+00:00"
>   }
> }
> ```

### Virtual accounts

#### `virtual_account.credited`

A bank transfer reached a virtual account. The amount less `transaction.fee` goes to your balance, and
`transaction.sender` says who sent the money.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "virtual_account.credited",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "transaction": {
>       "id": "01a197bc-0000-7000-8000-000000000002",
>       "reference": "va-MNFY-97-20261101163134-000033",
>       "mode": "Test",
>       "status": "Succeeded",
>       "amount": 2300000,
>       "currency": "NGN",
>       "amountPaid": 2300000,
>       "amountRefunded": 0,
>       "fee": 46000,
>       "feeBearer": "Organization",
>       "amountDue": 2300000,
>       "customer": {
>         "email": "ada@example.com",
>         "name": "Ada Obi"
>       },
>       "description": "Transfer into virtual account wallet_user_42",
>       "metadata": null,
>       "checkoutUrl": null,
>       "paymentMethod": "BankTransfer",
>       "gateway": "monnify",
>       "paidAt": "2026-11-01T15:31:35+00:00",
>       "failureReason": null,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "subscriptionId": null,
>       "source": "VirtualAccount",
>       "virtualAccountId": "01a197bc-0000-7000-8000-000000000005",
>       "walletId": null,
>       "createdAt": "2026-11-01T15:31:35+00:00",
>       "sender": {
>         "accountName": "BOLA ADE",
>         "accountNumber": "0123456789",
>         "bankCode": "057",
>         "sessionId": "090405261101163134000000000033"
>       },
>       "feePaidBy": null
>     },
>     "virtualAccount": {
>       "id": "01a197bc-0000-7000-8000-000000000005",
>       "reference": "wallet_user_42",
>       "mode": "Test",
>       "status": "Active",
>       "currency": "NGN",
>       "accountName": "Ada Obi",
>       "customer": {
>         "id": "01a197bc-0000-7000-8000-000000000007",
>         "email": "ada@example.com",
>         "name": "Ada Obi",
>         "externalId": "user_42",
>         "phone": "+2348031234567"
>       },
>       "accounts": [
>         {
>           "bankCode": "035",
>           "bankName": "Wema bank",
>           "accountNumber": "0012345678",
>           "accountName": "Ada Obi"
>         },
>         {
>           "bankCode": "232",
>           "bankName": "Sterling bank",
>           "accountNumber": "2212345678",
>           "accountName": "Ada Obi"
>         }
>       ],
>       "identityType": "Bvn",
>       "gateway": "monnify",
>       "metadata": null,
>       "failureReason": null,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "createdAt": "2026-11-01T15:31:00+00:00",
>       "deallocatedAt": null
>     }
>   }
> }
> ```

#### Who sent the money

`transaction.sender` appears on `wallet.credited` and `virtual_account.credited`. `TopUp` entries on a
[wallet's statement](https://hepaid-docs.tobee.dev/api-reference/wallets/list-wallet-transactions.md) carry it too.

| Field | Meaning |
| - | - |
| `accountName` | The name on the sending account. |
| `accountNumber` | The sending account's number. |
| `bankCode` | The sending bank's code, as in the [banks list](https://hepaid-docs.tobee.dev/api-reference/transfers/list-banks.md). |
| `sessionId` | The transfer's session ID. |

* **Who sees it:** webhooks and secret keys. A public key always gets `null`.
* **When it is `null`:** on credits from before this was added.
* **Recovered credits:** if the gateway's webhook never reached HePaid, `accountNumber` is masked and `bankCode` is the bank's NIP code until the webhook arrives.
* **Narration:** the sender's narration is not available from the gateway.

### Transfers

All three transfer events carry the [transfer](https://hepaid-docs.tobee.dev/api-reference/transfers/get-transfer.md). `sourceWallet` is the wallet's
reference for a withdrawal, and `batchReference` is set for a transfer in a batch.

#### `transfer.succeeded`

The bank confirmed the transfer, and `status` is `Succeeded`.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "transfer.succeeded",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000009",
>     "reference": "withdraw_ada_1",
>     "batchReference": null,
>     "sourceWallet": "wallet_user_42",
>     "mode": "Test",
>     "status": "Succeeded",
>     "amount": 500000,
>     "currency": "NGN",
>     "fee": 5000,
>     "recipient": {
>       "bankCode": "058",
>       "bankName": "GTBank",
>       "accountNumber": "0123456789",
>       "accountName": "ADA OBI"
>     },
>     "narration": "Withdrawal",
>     "metadata": null,
>     "gateway": "monnify",
>     "failureReason": null,
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T16:01:40+00:00",
>     "completedAt": "2026-11-01T16:02:10+00:00"
>   }
> }
> ```

#### `transfer.failed`

The transfer was not sent, or came straight back. `status` is `Failed` and `failureReason` says why. The amount and the
fee return to where they came from.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "transfer.failed",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000009",
>     "reference": "withdraw_ada_1",
>     "batchReference": null,
>     "sourceWallet": "wallet_user_42",
>     "mode": "Test",
>     "status": "Failed",
>     "amount": 500000,
>     "currency": "NGN",
>     "fee": 5000,
>     "recipient": {
>       "bankCode": "058",
>       "bankName": "GTBank",
>       "accountNumber": "0123456789",
>       "accountName": "ADA OBI"
>     },
>     "narration": "Withdrawal",
>     "metadata": null,
>     "gateway": "monnify",
>     "failureReason": "Transaction has expired",
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T16:01:40+00:00",
>     "completedAt": "2026-11-01T16:02:10+00:00"
>   }
> }
> ```

#### `transfer.reversed`

The receiving bank sent the transfer back. `status` is `Reversed`. The amount returns and the fee stays charged.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "transfer.reversed",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000009",
>     "reference": "withdraw_ada_1",
>     "batchReference": null,
>     "sourceWallet": "wallet_user_42",
>     "mode": "Test",
>     "status": "Reversed",
>     "amount": 500000,
>     "currency": "NGN",
>     "fee": 5000,
>     "recipient": {
>       "bankCode": "058",
>       "bankName": "GTBank",
>       "accountNumber": "0123456789",
>       "accountName": "ADA OBI"
>     },
>     "narration": "Withdrawal",
>     "metadata": null,
>     "gateway": "monnify",
>     "failureReason": "Reversed by the receiving bank.",
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T16:01:40+00:00",
>     "completedAt": "2026-11-01T16:02:10+00:00"
>   }
> }
> ```

#### `transfer_batch.completed`

Every transfer in the [batch](https://hepaid-docs.tobee.dev/api-reference/transfers/get-transfer-batch.md) has finished, and `succeededCount` and
`failedCount` give the totals. Each transfer also sends its own event. If the gateway refused the whole batch, `status`
is `Failed` and `failureReason` says why. `sourceWallet` is the wallet's reference when the batch was paid out of a
wallet.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "transfer_batch.completed",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "id": "01a197bc-0000-7000-8000-000000000013",
>     "reference": "payroll_nov",
>     "sourceWallet": null,
>     "mode": "Test",
>     "status": "Completed",
>     "narration": "November salaries",
>     "currency": "NGN",
>     "stopOnInvalidRecipient": false,
>     "count": 2,
>     "totalAmount": 1000000,
>     "totalFee": 10000,
>     "succeededCount": 1,
>     "failedCount": 1,
>     "gateway": "monnify",
>     "failureReason": null,
>     "productId": "01a197bc-0000-7000-8000-000000000003",
>     "organizationId": "01a197bc-0000-7000-8000-000000000004",
>     "createdAt": "2026-11-01T16:00:00+00:00",
>     "completedAt": "2026-11-01T16:05:00+00:00"
>   }
> }
> ```

### Refunds

Both refund events carry the [refund](https://hepaid-docs.tobee.dev/api-reference/refunds/get-refund.md) and its transaction.

#### `refund.succeeded`

The refund went through. `transaction.amountRefunded` and `transaction.status` show the new totals.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "refund.succeeded",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "refund": {
>       "id": "01a197bc-0000-7000-8000-000000000010",
>       "transactionId": "01a197bc-0000-7000-8000-000000000002",
>       "mode": "Test",
>       "amount": 200000,
>       "currency": "NGN",
>       "reason": "Customer returned one item",
>       "status": "Succeeded",
>       "failureReason": null,
>       "completedAt": "2026-11-02T09:15:20+00:00",
>       "createdAt": "2026-11-02T09:15:00+00:00"
>     },
>     "transaction": {
>       "id": "01a197bc-0000-7000-8000-000000000002",
>       "reference": "order_1042",
>       "mode": "Test",
>       "status": "PartiallyRefunded",
>       "amount": 500000,
>       "currency": "NGN",
>       "amountPaid": 500000,
>       "amountRefunded": 200000,
>       "fee": 7500,
>       "feeBearer": "Organization",
>       "amountDue": 500000,
>       "customer": {
>         "email": "ada@example.com",
>         "name": "Ada Obi"
>       },
>       "description": "Order 1042",
>       "metadata": null,
>       "checkoutUrl": null,
>       "paymentMethod": "Card",
>       "gateway": "monnify",
>       "paidAt": "2026-11-01T15:31:35+00:00",
>       "failureReason": null,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "subscriptionId": null,
>       "source": "Checkout",
>       "virtualAccountId": null,
>       "walletId": null,
>       "createdAt": "2026-11-01T15:30:02+00:00",
>       "sender": null,
>       "feePaidBy": null
>     }
>   }
> }
> ```

#### `refund.failed`

The refund did not go through, and `refund.failureReason` says why.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "refund.failed",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "refund": {
>       "id": "01a197bc-0000-7000-8000-000000000010",
>       "transactionId": "01a197bc-0000-7000-8000-000000000002",
>       "mode": "Test",
>       "amount": 200000,
>       "currency": "NGN",
>       "reason": "Customer returned one item",
>       "status": "Failed",
>       "failureReason": "The gateway refused the refund.",
>       "completedAt": "2026-11-02T09:15:20+00:00",
>       "createdAt": "2026-11-02T09:15:00+00:00"
>     },
>     "transaction": {
>       "id": "01a197bc-0000-7000-8000-000000000002",
>       "reference": "order_1042",
>       "mode": "Test",
>       "status": "Succeeded",
>       "amount": 500000,
>       "currency": "NGN",
>       "amountPaid": 500000,
>       "amountRefunded": 0,
>       "fee": 7500,
>       "feeBearer": "Organization",
>       "amountDue": 500000,
>       "customer": {
>         "email": "ada@example.com",
>         "name": "Ada Obi"
>       },
>       "description": "Order 1042",
>       "metadata": null,
>       "checkoutUrl": null,
>       "paymentMethod": "Card",
>       "gateway": "monnify",
>       "paidAt": "2026-11-01T15:31:35+00:00",
>       "failureReason": null,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "subscriptionId": null,
>       "source": "Checkout",
>       "virtualAccountId": null,
>       "walletId": null,
>       "createdAt": "2026-11-01T15:30:02+00:00",
>       "sender": null,
>       "feePaidBy": null
>     }
>   }
> }
> ```

### Subscriptions

All four subscription events carry the [subscription](https://hepaid-docs.tobee.dev/api-reference/subscriptions/get-subscription.md) and a `reason`,
which is `null` unless a payment failed or the subscription ended.

#### `subscription.activated`

The first payment succeeded, and `status` is `Active`.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "subscription.activated",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "subscription": {
>       "id": "01a197bc-0000-7000-8000-000000000012",
>       "reference": "sub_ada_pro",
>       "mode": "Test",
>       "status": "Active",
>       "plan": {
>         "id": "01a197bc-0000-7000-8000-000000000011",
>         "productId": "01a197bc-0000-7000-8000-000000000003",
>         "mode": "Test",
>         "code": "pro_monthly",
>         "name": "Pro monthly",
>         "amount": 500000,
>         "currency": "NGN",
>         "feeBearer": null,
>         "interval": "Month",
>         "intervalCount": 1,
>         "active": true,
>         "createdAt": "2026-10-01T10:00:00+00:00"
>       },
>       "customer": {
>         "id": "01a197bc-0000-7000-8000-000000000007",
>         "email": "ada@example.com",
>         "name": "Ada Obi",
>         "externalId": "user_42",
>         "phone": "+2348031234567"
>       },
>       "currentPeriodStart": "2026-11-01T15:31:35+00:00",
>       "currentPeriodEnd": "2026-12-01T15:31:35+00:00",
>       "nextChargeAt": "2026-12-01T15:31:35+00:00",
>       "failedAttempts": 0,
>       "cancelAtPeriodEnd": false,
>       "canceledAt": null,
>       "cancelReason": null,
>       "hasPaymentMethod": true,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "createdAt": "2026-11-01T15:30:02+00:00"
>     },
>     "reason": null
>   }
> }
> ```

#### `subscription.charged`

A renewal payment succeeded. The period moves on and `failedAttempts` goes back to `0`.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "subscription.charged",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "subscription": {
>       "id": "01a197bc-0000-7000-8000-000000000012",
>       "reference": "sub_ada_pro",
>       "mode": "Test",
>       "status": "Active",
>       "plan": {
>         "id": "01a197bc-0000-7000-8000-000000000011",
>         "productId": "01a197bc-0000-7000-8000-000000000003",
>         "mode": "Test",
>         "code": "pro_monthly",
>         "name": "Pro monthly",
>         "amount": 500000,
>         "currency": "NGN",
>         "feeBearer": null,
>         "interval": "Month",
>         "intervalCount": 1,
>         "active": true,
>         "createdAt": "2026-10-01T10:00:00+00:00"
>       },
>       "customer": {
>         "id": "01a197bc-0000-7000-8000-000000000007",
>         "email": "ada@example.com",
>         "name": "Ada Obi",
>         "externalId": "user_42",
>         "phone": "+2348031234567"
>       },
>       "currentPeriodStart": "2026-12-01T15:31:35+00:00",
>       "currentPeriodEnd": "2027-01-01T15:31:35+00:00",
>       "nextChargeAt": "2027-01-01T15:31:35+00:00",
>       "failedAttempts": 0,
>       "cancelAtPeriodEnd": false,
>       "canceledAt": null,
>       "cancelReason": null,
>       "hasPaymentMethod": true,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "createdAt": "2026-11-01T15:30:02+00:00"
>     },
>     "reason": null
>   }
> }
> ```

#### `subscription.past_due`

A renewal payment failed. `status` is `PastDue`, `reason` says why, and HePaid tries again at `nextChargeAt`.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "subscription.past_due",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "subscription": {
>       "id": "01a197bc-0000-7000-8000-000000000012",
>       "reference": "sub_ada_pro",
>       "mode": "Test",
>       "status": "PastDue",
>       "plan": {
>         "id": "01a197bc-0000-7000-8000-000000000011",
>         "productId": "01a197bc-0000-7000-8000-000000000003",
>         "mode": "Test",
>         "code": "pro_monthly",
>         "name": "Pro monthly",
>         "amount": 500000,
>         "currency": "NGN",
>         "feeBearer": null,
>         "interval": "Month",
>         "intervalCount": 1,
>         "active": true,
>         "createdAt": "2026-10-01T10:00:00+00:00"
>       },
>       "customer": {
>         "id": "01a197bc-0000-7000-8000-000000000007",
>         "email": "ada@example.com",
>         "name": "Ada Obi",
>         "externalId": "user_42",
>         "phone": "+2348031234567"
>       },
>       "currentPeriodStart": "2026-11-01T15:31:35+00:00",
>       "currentPeriodEnd": "2026-12-01T15:31:35+00:00",
>       "nextChargeAt": "2026-12-02T15:31:35+00:00",
>       "failedAttempts": 1,
>       "cancelAtPeriodEnd": false,
>       "canceledAt": null,
>       "cancelReason": null,
>       "hasPaymentMethod": true,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "createdAt": "2026-11-01T15:30:02+00:00"
>     },
>     "reason": "Card declined."
>   }
> }
> ```

#### `subscription.canceled`

The subscription ended, because it was canceled or because the retries ran out. `status` is `Canceled` and `reason` says
why.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "subscription.canceled",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "subscription": {
>       "id": "01a197bc-0000-7000-8000-000000000012",
>       "reference": "sub_ada_pro",
>       "mode": "Test",
>       "status": "Canceled",
>       "plan": {
>         "id": "01a197bc-0000-7000-8000-000000000011",
>         "productId": "01a197bc-0000-7000-8000-000000000003",
>         "mode": "Test",
>         "code": "pro_monthly",
>         "name": "Pro monthly",
>         "amount": 500000,
>         "currency": "NGN",
>         "feeBearer": null,
>         "interval": "Month",
>         "intervalCount": 1,
>         "active": true,
>         "createdAt": "2026-10-01T10:00:00+00:00"
>       },
>       "customer": {
>         "id": "01a197bc-0000-7000-8000-000000000007",
>         "email": "ada@example.com",
>         "name": "Ada Obi",
>         "externalId": "user_42",
>         "phone": "+2348031234567"
>       },
>       "currentPeriodStart": "2026-11-01T15:31:35+00:00",
>       "currentPeriodEnd": "2026-12-01T15:31:35+00:00",
>       "nextChargeAt": null,
>       "failedAttempts": 0,
>       "cancelAtPeriodEnd": false,
>       "canceledAt": "2026-12-08T15:31:35+00:00",
>       "cancelReason": "Payment failed after 3 retries: Card declined.",
>       "hasPaymentMethod": true,
>       "productId": "01a197bc-0000-7000-8000-000000000003",
>       "organizationId": "01a197bc-0000-7000-8000-000000000004",
>       "createdAt": "2026-11-01T15:30:02+00:00"
>     },
>     "reason": "Payment failed after 3 retries: Card declined."
>   }
> }
> ```

### Test event

#### `ping`

You chose **Send test** on the endpoint in the console. Use it to check your signature code.

> [accordion] Sample payload
>
> ```json theme={null}
> {
>   "id": "01a197bc-0000-7000-8000-000000000001",
>   "type": "ping",
>   "createdAt": "2026-11-01T15:31:36+00:00",
>   "mode": "Test",
>   "data": {
>     "message": "Hello from HePaid",
>     "endpointId": "01a197bc-0000-7000-8000-000000000014"
>   }
> }
> ```


This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.