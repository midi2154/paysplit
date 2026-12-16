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

# Get a wallet

> Returns the wallet with its funding account and balance: what can be withdrawn now, and what is on its way out. Works with a public or a secret key.

> [!TIP]
>
> `balance.available` is what the customer can withdraw now. `balance.inTransit` is withdrawals on their way out, with their
> fees: already taken off `available`, and returned to it if they fail.


## OpenAPI

````yaml openapi/product.json GET /v1/wallets/{reference}
openapi: 3.0.0
info:
  title: HePaid API
  description: >-
    The HePaid API lets your product take one-off payments through the hosted
    checkout, refund them, and run subscriptions that renew automatically. Every
    amount is an integer in minor units (kobo for NGN). Every response is
    wrapped in `{ success, data, error }`. Writes need an `Idempotency-Key`
    header so retries are safe. Outcomes that depend on the gateway (payments,
    refunds, renewals) arrive as signed webhooks.
  version: v1
servers:
  - url: https://hepaid-be-dev-14573850302.europe-west1.run.app
    description: Test (test keys)
security: []
tags:
  - name: Product
    description: Check an API key and see what it belongs to.
  - name: Transactions
    description: One-off payments through the hosted checkout.
  - name: Refunds
    description: Give back all or part of a successful payment.
  - name: Plans
    description: What a subscription charges and how often.
  - name: Subscriptions
    description: 'Recurring payments: sign-up, renewals and cancellation.'
  - name: Payment requests
    description: Ask a HePaid app user to pay from their wallet.
paths:
  /v1/wallets/{reference}:
    get:
      tags:
        - Wallets
      summary: Get a wallet
      description: >-
        Returns the wallet with its funding account and balance: what can be
        withdrawn now, and what is on its way out. Works with a public or a
        secret key.
      operationId: getWallet
      parameters:
        - name: reference
          in: path
          required: true
          description: The reference you gave when creating the wallet.
          schema:
            type: string
      responses:
        '200':
          description: The wallet.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfWalletDto'
              example:
                success: true
                data:
                  id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e0d
                  reference: wallet_ada
                  mode: Test
                  status: Active
                  currency: NGN
                  customer:
                    id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e07
                    email: ada@example.com
                    name: Ada Obi
                    externalId: user_42
                    phone: '+2348031234567'
                  fundingAccount:
                    accountName: Acme Shop - Ada Obi
                    accounts:
                      - bankCode: '50515'
                        bankName: Moniepoint Microfinance Bank
                        accountNumber: '6254727990'
                        accountName: Acme Shop - Ada Obi
                    identityType: Bvn
                    gateway: monnify
                  balance:
                    available: 143750
                    inTransit: 102500
                  metadata:
                    tier: gold
                  failureReason: null
                  productId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02
                  organizationId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01
                  createdAt: '2026-10-14T09:30:00+00:00'
                  closedAt: null
                  link:
                    status: Active
                    createdAt: '2026-10-14T09:31:00+00:00'
                    decidedAt: '2026-10-14T09:50:00+00:00'
                  topUpFeePayer: Recipient
                error: null
        '401':
          description: >-
            The API key is missing, malformed, revoked, or belongs to a disabled
            product or organization. Codes: `unauthorized`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                unauthorized:
                  summary: unauthorized
                  description: Authentication required.
                  value:
                    success: false
                    data: null
                    error:
                      code: unauthorized
                      message: Authentication required.
                      details: null
        '403':
          description: Forbidden
        '404':
          description: >-
            Nothing matches that reference or id in this product and mode.
            Codes: `not_found`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                not_found:
                  summary: not_found
                  description: No wallet with reference 'wallet_ada'.
                  value:
                    success: false
                    data: null
                    error:
                      code: not_found
                      message: No wallet with reference 'wallet_ada'.
                      details: null
        '429':
          description: >-
            Rate limited: 300 requests per minute per API key. Codes:
            `rate_limited`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                rate_limited:
                  summary: rate_limited
                  description: Too many requests. Slow down and try again shortly.
                  value:
                    success: false
                    data: null
                    error:
                      code: rate_limited
                      message: Too many requests. Slow down and try again shortly.
                      details: null
        '500':
          description: >-
            Unexpected error on HePaid's side. Safe to retry with the same
            Idempotency-Key. Codes: `internal_error`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                internal_error:
                  summary: internal_error
                  description: Something went wrong. Please try again.
                  value:
                    success: false
                    data: null
                    error:
                      code: internal_error
                      message: Something went wrong. Please try again.
                      details: null
      security:
        - ApiKey: []
components:
  schemas:
    ApiResponseOfWalletDto:
      type: object
      description: The envelope every API response uses, success or failure.
      additionalProperties: false
      properties:
        success:
          type: boolean
          description: >-
            True when the call succeeded and data is set; false when error is
            set.
        data:
          description: The result. Null on failure.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/WalletDto'
        error:
          description: What went wrong. Null on success.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/ApiError'
    ApiResponseOfObject:
      type: object
      description: The envelope every API response uses, success or failure.
      additionalProperties: false
      properties:
        success:
          type: boolean
          description: >-
            True when the call succeeded and data is set; false when error is
            set.
        data:
          description: The result. Null on failure.
          nullable: true
        error:
          description: What went wrong. Null on success.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/ApiError'
    WalletDto:
      type: object
      description: >-
        A customer's balance with you, topped up by bank transfer into its
        funding account and spent by transfers out.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the wallet.
          format: guid
        reference:
          type: string
          description: Your reference, unique per product and mode.
        mode:
          description: Test or Live.
          oneOf:
            - $ref: '#/components/schemas/Mode'
        status:
          description: >-
            Pending while the funding account is reserved, then Active. Failed
            when the gateway refused the account; Closed once you closed it.
          oneOf:
            - $ref: '#/components/schemas/WalletStatus'
        currency:
          type: string
          description: ISO 4217 code; one per wallet.
        customer:
          description: The customer the wallet belongs to.
          oneOf:
            - $ref: '#/components/schemas/SubscriptionCustomerDto'
        fundingAccount:
          description: >-
            The account numbers that top the wallet up. Null until the gateway
            reserved them.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/WalletFundingAccountDto'
        balance:
          description: What the wallet holds.
          oneOf:
            - $ref: '#/components/schemas/WalletBalanceDto'
        metadata:
          type: object
          description: The key/value pairs you attached.
          nullable: true
          additionalProperties:
            type: string
        failureReason:
          type: string
          description: Why the gateway refused the funding account, when it did.
          nullable: true
        productId:
          type: string
          description: The product the wallet belongs to.
          format: guid
        organizationId:
          type: string
          description: The organization that owns the product.
          format: guid
        createdAt:
          type: string
          description: When the wallet was created.
          format: date-time
        closedAt:
          type: string
          description: When it was closed.
          format: date-time
          nullable: true
        link:
          description: >-
            Whether the customer has this wallet in the HePaid app. Null until
            HePaid matched the customer to a HePaid account.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/WalletLinkDto'
        topUpFeePayer:
          description: >-
            Who pays HePaid's fee on this wallet's top-ups: Recipient (out of
            the top-up) or Organization (from your balance; out of the top-up
            when the balance cannot cover it). The wallet's own setting, else
            the product's.
          oneOf:
            - $ref: '#/components/schemas/TopUpFeePayer'
    ApiError:
      type: object
      description: Why a request failed.
      additionalProperties: false
      properties:
        code:
          type: string
          description: >-
            A stable snake_case code to branch on, such as not_found or
            validation_failed.
        message:
          type: string
          description: A sentence for humans. Safe to log; the wording may change.
        details:
          description: >-
            Extra information when there is any. For validation_failed, a map of
            field name to messages.
          nullable: true
    Mode:
      type: string
      description: >-
        Test and live data never mix: every payment-related record carries its
        mode.
      x-enumNames:
        - Test
        - Live
      enum:
        - Test
        - Live
    WalletStatus:
      type: string
      description: ''
      x-enumNames:
        - Pending
        - Active
        - Failed
        - Closed
      enum:
        - Pending
        - Active
        - Failed
        - Closed
    SubscriptionCustomerDto:
      type: object
      description: The customer a subscription belongs to.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the customer record.
          format: guid
        email:
          type: string
          description: The customer's email.
        name:
          type: string
          description: The customer's name, if given.
          nullable: true
        externalId:
          type: string
          description: Your id for the customer, if given when subscribing.
          nullable: true
        phone:
          type: string
          description: >-
            The customer's mobile number in E.164 form, if given when opening a
            wallet.
          nullable: true
    WalletFundingAccountDto:
      type: object
      description: Where to send money to top up a wallet.
      additionalProperties: false
      properties:
        accountName:
          type: string
          description: The name banks show for the account.
        accounts:
          type: array
          description: The account numbers to pay into, one per partner bank.
          items:
            $ref: '#/components/schemas/VirtualAccountNumberDto'
        identityType:
          description: >-
            Which identity numbers were last given for the account: Bvn, Nin or
            Both. The numbers themselves are not kept.
          oneOf:
            - $ref: '#/components/schemas/VirtualAccountIdentity'
        gateway:
          type: string
          description: The gateway holding the account.
    WalletBalanceDto:
      type: object
      description: A wallet's money, in minor units.
      additionalProperties: false
      properties:
        available:
          type: integer
          description: What can be withdrawn now.
          format: int64
        inTransit:
          type: integer
          description: >-
            Withdrawals on their way out, with their fees. Already taken off the
            available balance; returned to it if they fail.
          format: int64
    WalletLinkDto:
      type: object
      description: The wallet's place in its customer's HePaid app.
      additionalProperties: false
      properties:
        status:
          description: >-
            Pending: offered to the customer, waiting for them to accept.
            Active: in their app; from then on only they can withdraw from it,
            and you can still credit it. Declined: they said it is not theirs.
            Ended: they deleted their HePaid account; the wallet is yours to
            withdraw from again (wallet.unlinked).
          oneOf:
            - $ref: '#/components/schemas/WalletLinkStatus'
        createdAt:
          type: string
          description: When HePaid matched the customer and offered the wallet.
          format: date-time
        decidedAt:
          type: string
          description: When they accepted or declined, or when the link ended.
          format: date-time
          nullable: true
    TopUpFeePayer:
      type: string
      description: Who pays HePaid's fee on a wallet top-up.
      x-enumNames:
        - Recipient
        - Organization
      enum:
        - Recipient
        - Organization
    VirtualAccountNumberDto:
      type: object
      description: One bank account number that pays into the virtual account.
      additionalProperties: false
      properties:
        bankCode:
          type: string
          description: The bank's code at the gateway, as used for transfers.
        bankName:
          type: string
          description: The bank's name, to show the customer.
        accountNumber:
          type: string
          description: The account number the customer transfers to.
        accountName:
          type: string
          description: The name the customer's bank shows for it.
    VirtualAccountIdentity:
      type: string
      description: >-
        Which identity number the customer gave when the account was reserved.
        The number itself is never stored.
      x-enumNames:
        - None
        - Bvn
        - Nin
        - Both
      enum:
        - None
        - Bvn
        - Nin
        - Both
    WalletLinkStatus:
      type: string
      description: ''
      x-enumNames:
        - Pending
        - Active
        - Declined
        - Ended
      enum:
        - Pending
        - Active
        - Declined
        - Ended
  securitySchemes:
    ApiKey:
      type: http
      description: >-
        `Authorization: Bearer <api key>`. Keys look like `hp_test_sk_…`,
        `hp_live_sk_…` (secret) or `hp_test_pk_…`, `hp_live_pk_…` (public). The
        key decides the mode: a test key only ever sees test data. Secret keys
        stay on your server; public keys may live in a browser and can only
        read. Create keys in the console under Products.
      scheme: bearer
      bearerFormat: hp_{test|live}_{sk|pk}_…

````

This documentation is built and hosted on [Mintlify](https://mintlify.com), a developer documentation platform.