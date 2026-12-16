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

# Credit a wallet

> Moves money from your balance into one of your customers' wallets, inside HePaid: no gateway, no fee, and it settles in this request. Use it to pay salaries or earnings into wallets your customers see in the HePaid app (they are notified). Name the wallet in the path by your reference or by HePaid's id. For many wallets at once, use the batch endpoint.

To pay out of another of your wallets instead of your balance, such as one an employer tops up to fund their own payroll, name it with `sourceWalletReference` or `sourceWalletId`, not both. It must hold enough, in the same currency, and not be in its owner's HePaid app. Its statement shows a `WalletCredit` entry, and the customer sees the wallet's account name as the sender, via your product.

Needs a secret key and an `Idempotency-Key` header.

> [!TIP]
>
> A credit settles inside this request: when the response arrives the money has left your balance and is in the wallet. The
> wallet's statement shows it as a `Credit` with your reference, and a customer who has the wallet in the HePaid app is
> notified. There is no fee.

> [!NOTE]
>
> **Naming the wallet.** `{wallet}` in the path is the reference you gave the wallet, or HePaid's `id` for it. The body's
> `reference` is the credit's own reference, not the wallet's.

> [!NOTE]
>
> **Paying out of another wallet.** The money comes out of your balance unless you name one of your wallets as the source,
> with `sourceWalletReference` or `sourceWalletId` (not both). Use it when, say, an employer tops up a wallet to fund their
> own payroll. The source wallet must hold enough, in the same currency, and cannot be in its owner's HePaid app or be the
> wallet you are crediting (`same_wallet`). Its statement shows a `WalletCredit` entry, the response's `sourceWallet` names
> it, and the customer sees the source wallet's account name as the sender, via your product.

> [!NOTE]
>
> Only `Active` wallets can be credited, in their own currency. A wallet the customer accepted in the HePaid app can still be
> credited by you; only withdrawals are theirs alone.


## OpenAPI

````yaml openapi/product.json POST /v1/wallets/{wallet}/credits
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
  /v1/wallets/{wallet}/credits:
    post:
      tags:
        - Wallets
      summary: Credit a wallet
      description: >-
        Moves money from your balance into one of your customers' wallets,
        inside HePaid: no gateway, no fee, and it settles in this request. Use
        it to pay salaries or earnings into wallets your customers see in the
        HePaid app (they are notified). Name the wallet in the path by your
        reference or by HePaid's id. For many wallets at once, use the batch
        endpoint.


        To pay out of another of your wallets instead of your balance, such as
        one an employer tops up to fund their own payroll, name it with
        `sourceWalletReference` or `sourceWalletId`, not both. It must hold
        enough, in the same currency, and not be in its owner's HePaid app. Its
        statement shows a `WalletCredit` entry, and the customer sees the
        wallet's account name as the sender, via your product.


        Needs a secret key and an `Idempotency-Key` header.
      operationId: creditWallet
      parameters:
        - name: wallet
          in: path
          required: true
          description: >-
            The reference you gave when creating the wallet, or HePaid's id for
            it.
          schema:
            type: string
          example: ''
        - name: Idempotency-Key
          in: header
          required: true
          description: >-
            A unique value per operation, such as a UUID. Repeating a request
            with the same key returns the stored response instead of running it
            again; the same key with a different body is rejected
            (`idempotency_key_reused`). Keys are scoped to your organization and
            mode.
          schema:
            type: string
            maxLength: 255
          example: 9c1f0c6e-3d2a-4f7b-9e8d-1a2b3c4d5e6f
      requestBody:
        x-name: CreditWalletRequest
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreditWalletRequest'
            example:
              reference: salary_2026_10_ada
              amount: 25000000
              currency: NGN
              narration: October salary
              metadata:
                payslip: PS-2026-10-42
              sourceWalletReference: null
              sourceWalletId: null
        required: true
        x-position: 1
      responses:
        '200':
          description: The credit. The money is already in the wallet.
          headers:
            Idempotent-Replayed:
              description: >-
                Present, with value `true`, when this response was stored for an
                earlier request with the same Idempotency-Key.
              schema:
                type: boolean
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfWalletCreditDto'
              example:
                success: true
                data:
                  id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e13
                  reference: salary_2026_10_ada
                  batchReference: null
                  wallet: wallet_ada
                  sourceWallet: null
                  amount: 25000000
                  currency: NGN
                  narration: October salary
                  metadata:
                    payslip: PS-2026-10-42
                  createdAt: '2026-10-31T09:30:00+00:00'
                error: null
        '400':
          description: >-
            The request is not valid. Codes: `validation_failed`,
            `idempotency_key_required`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                validation_failed:
                  summary: validation_failed
                  description: Amount must be between 100 and 10,000,000,000 minor units.
                  value:
                    success: false
                    data: null
                    error:
                      code: validation_failed
                      message: >-
                        Amount must be between 100 and 10,000,000,000 minor
                        units.
                      details:
                        amount:
                          - >-
                            Amount must be between 100 and 10,000,000,000 minor
                            units.
                idempotency_key_required:
                  summary: idempotency_key_required
                  description: >-
                    Send a unique Idempotency-Key header (max 255 characters)
                    with every write request.
                  value:
                    success: false
                    data: null
                    error:
                      code: idempotency_key_required
                      message: >-
                        Send a unique Idempotency-Key header (max 255
                        characters) with every write request.
                      details: null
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
          description: 'This key is not allowed to do this. Codes: `secret_key_required`.'
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                secret_key_required:
                  summary: secret_key_required
                  description: This action needs a secret API key.
                  value:
                    success: false
                    data: null
                    error:
                      code: secret_key_required
                      message: This action needs a secret API key.
                      details: null
        '409':
          description: >-
            The request clashes with an existing record or one still being
            processed. Codes: `idempotency_in_progress`, `duplicate_reference`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                idempotency_in_progress:
                  summary: idempotency_in_progress
                  description: >-
                    A request with this Idempotency-Key is still being
                    processed.
                  value:
                    success: false
                    data: null
                    error:
                      code: idempotency_in_progress
                      message: >-
                        A request with this Idempotency-Key is still being
                        processed.
                      details: null
                duplicate_reference:
                  summary: duplicate_reference
                  description: >-
                    A wallet credit with reference 'salary_2026_10_ada' already
                    exists.
                  value:
                    success: false
                    data: null
                    error:
                      code: duplicate_reference
                      message: >-
                        A wallet credit with reference 'salary_2026_10_ada'
                        already exists.
                      details: null
        '422':
          description: >-
            The request is well-formed but cannot be carried out. Codes:
            `idempotency_key_reused`, `product_disabled`, `wallet_not_found`,
            `wallet_not_active`, `currency_mismatch`, `insufficient_balance`,
            `same_wallet`, `wallet_controlled_by_person`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                idempotency_key_reused:
                  summary: idempotency_key_reused
                  description: >-
                    This Idempotency-Key was already used with a different
                    request.
                  value:
                    success: false
                    data: null
                    error:
                      code: idempotency_key_reused
                      message: >-
                        This Idempotency-Key was already used with a different
                        request.
                      details: null
                product_disabled:
                  summary: product_disabled
                  description: This product is disabled.
                  value:
                    success: false
                    data: null
                    error:
                      code: product_disabled
                      message: This product is disabled.
                      details: null
                wallet_not_found:
                  summary: wallet_not_found
                  description: No wallet with reference 'wallet_ada'.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallet_not_found
                      message: No wallet with reference 'wallet_ada'.
                      details: null
                wallet_not_active:
                  summary: wallet_not_active
                  description: >-
                    Wallet 'wallet_ada' is Closed; only active wallets can be
                    credited.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallet_not_active
                      message: >-
                        Wallet 'wallet_ada' is Closed; only active wallets can
                        be credited.
                      details: null
                currency_mismatch:
                  summary: currency_mismatch
                  description: Wallet 'wallet_ada' holds NGN, not USD.
                  value:
                    success: false
                    data: null
                    error:
                      code: currency_mismatch
                      message: Wallet 'wallet_ada' holds NGN, not USD.
                      details: null
                insufficient_balance:
                  summary: insufficient_balance
                  description: 'Available: 120000 (minor units); this credit needs 25000000.'
                  value:
                    success: false
                    data: null
                    error:
                      code: insufficient_balance
                      message: >-
                        Available: 120000 (minor units); this credit needs
                        25000000.
                      details: null
                same_wallet:
                  summary: same_wallet
                  description: Wallet 'wallet_ada' cannot credit itself.
                  value:
                    success: false
                    data: null
                    error:
                      code: same_wallet
                      message: Wallet 'wallet_ada' cannot credit itself.
                      details: null
                wallet_controlled_by_person:
                  summary: wallet_controlled_by_person
                  description: >-
                    Wallet 'employer_acme' is in its owner's HePaid app; only
                    they can withdraw from it.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallet_controlled_by_person
                      message: >-
                        Wallet 'employer_acme' is in its owner's HePaid app;
                        only they can withdraw from it.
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
    CreditWalletRequest:
      type: object
      example:
        reference: salary_2026_10_ada
        amount: 25000000
        currency: NGN
        narration: October salary
        metadata:
          payslip: PS-2026-10-42
        sourceWalletReference: null
        sourceWalletId: null
      additionalProperties: false
      required:
        - reference
        - narration
      properties:
        reference:
          type: string
          description: >-
            Your own unique reference for the credit. Letters, digits and . _ :
            - only, up to 100 characters. Unique per product and mode.
          maxLength: 100
          minLength: 0
          pattern: ^[A-Za-z0-9_.:-]+$
          nullable: false
          example: salary_2026_10_ada
        amount:
          type: integer
          description: >-
            What the wallet receives, in minor units, at least 100. It comes out
            of your balance, or the source wallet; no fee is charged.
          format: int64
          maximum: 10000000000
          minimum: 100
          example: 25000000
        currency:
          type: string
          description: ISO 4217 code; the wallet's currency.
          example: NGN
        narration:
          type: string
          description: >-
            What the customer sees on their statement, such as "October salary".
            Up to 100 characters.
          maxLength: 100
          minLength: 0
          nullable: false
          example: October salary
        metadata:
          type: object
          description: Up to 20 string key/value pairs, returned on the credit.
          nullable: true
          example:
            payslip: PS-2026-10-42
          additionalProperties:
            type: string
        sourceWalletReference:
          type: string
          description: >-
            Another of your wallets' references, to pay out of that wallet
            instead of your balance. Send this or `sourceWalletId`, not both.
          maxLength: 100
          minLength: 0
          nullable: true
          example: null
        sourceWalletId:
          type: string
          description: >-
            HePaid's id for the wallet to pay out of, instead of its reference.
            Send this or `sourceWalletReference`, not both.
          format: guid
          nullable: true
          example: null
    ApiResponseOfWalletCreditDto:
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
            - $ref: '#/components/schemas/WalletCreditDto'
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
    WalletCreditDto:
      type: object
      description: >-
        Money moved from your balance, or from another of your wallets, into a
        customer's wallet. Amounts in minor units.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the credit.
          format: guid
        reference:
          type: string
          description: Your reference, unique per product and mode.
        batchReference:
          type: string
          description: The batch it was part of, when it was.
          nullable: true
        wallet:
          type: string
          description: The wallet's reference.
        sourceWallet:
          type: string
          description: >-
            The reference of the wallet the money came out of; null when it came
            from your balance.
          nullable: true
        amount:
          type: integer
          description: What the wallet received. No fee is charged.
          format: int64
        currency:
          type: string
          description: ISO 4217 code.
        narration:
          type: string
          description: What the customer sees on their statement.
        metadata:
          type: object
          description: The key/value pairs you attached.
          nullable: true
          additionalProperties:
            type: string
        createdAt:
          type: string
          description: When it was credited; credits settle at once.
          format: date-time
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