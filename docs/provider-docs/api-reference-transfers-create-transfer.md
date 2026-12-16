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

# Create a transfer

> Sends money from your balance to a bank account. The amount plus HePaid's fee (`fee`, from your transfer fee rules) leaves your available balance at once; the transfer is `Pending` until a gateway takes it, `Processing` while the gateway works, then `Succeeded`, or `Failed` with the amount and the fee back on your balance. A bank can still return the money later: `Reversed`, with the amount back and the fee kept. Each outcome comes as a `transfer.succeeded`, `transfer.failed` or `transfer.reversed` webhook.

Resolve the recipient first with the name enquiry and send the name it returned: a mismatched name fails at the bank.

With `sourceWallet`, the transfer is a withdrawal from that customer's wallet: the amount and the fee come out of the wallet, and a failure or reversal returns them to it. A closed wallet can still withdraw what is left in it. Where the gateway supports it, the recipient's bank shows the wallet's funding account as the sender instead of HePaid. A wallet its customer accepted into the HePaid app is theirs to withdraw from, not yours.

Needs a secret key and an `Idempotency-Key` header. Retrying with the same key returns the first transfer instead of sending twice.

> [!TIP]
>
> Call [resolve a bank account](https://hepaid-docs.tobee.dev/api-reference/transfers/resolve-bank-account.md) first and send the name it returns as
> `recipient.accountName`. Listen for `transfer.succeeded`, `transfer.failed` and `transfer.reversed` rather than polling.

> [!NOTE]
>
> Paying someone's HePaid wallet? Use [Pay someone's HePaid wallet](https://hepaid-docs.tobee.dev/api-reference/people/credit-person.md) instead of a transfer
> to their HePaid account number: it stays inside HePaid, so it is free and lands at once.

> [!NOTE]
>
> `fee` is HePaid's charge for the transfer under your transfer fee rules, fixed when it is requested and taken from your
> balance on top of `amount`. The recipient receives the full `amount`. A failed transfer returns both; a reversed one
> returns the amount and keeps the fee. What the gateway itself charges is HePaid's cost, not yours.

> [!NOTE]
>
> Set `sourceWallet` to a [wallet](https://hepaid-docs.tobee.dev/api-reference/wallets/create-wallet.md)'s reference to withdraw from that customer's wallet
> instead of your balance. The amount and the fee come out of the wallet, and anything returned goes back to it. On Monnify,
> the recipient's bank statement names the wallet's funding account as the sender rather than HePaid. A wallet the customer
> accepted in the HePaid app is theirs to withdraw from, so naming it returns `wallet_controlled_by_person`.


## OpenAPI

````yaml openapi/product.json POST /v1/transfers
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
  /v1/transfers:
    post:
      tags:
        - Transfers
      summary: Create a transfer
      description: >-
        Sends money from your balance to a bank account. The amount plus
        HePaid's fee (`fee`, from your transfer fee rules) leaves your available
        balance at once; the transfer is `Pending` until a gateway takes it,
        `Processing` while the gateway works, then `Succeeded`, or `Failed` with
        the amount and the fee back on your balance. A bank can still return the
        money later: `Reversed`, with the amount back and the fee kept. Each
        outcome comes as a `transfer.succeeded`, `transfer.failed` or
        `transfer.reversed` webhook.


        Resolve the recipient first with the name enquiry and send the name it
        returned: a mismatched name fails at the bank.


        With `sourceWallet`, the transfer is a withdrawal from that customer's
        wallet: the amount and the fee come out of the wallet, and a failure or
        reversal returns them to it. A closed wallet can still withdraw what is
        left in it. Where the gateway supports it, the recipient's bank shows
        the wallet's funding account as the sender instead of HePaid. A wallet
        its customer accepted into the HePaid app is theirs to withdraw from,
        not yours.


        Needs a secret key and an `Idempotency-Key` header. Retrying with the
        same key returns the first transfer instead of sending twice.
      operationId: createTransfer
      parameters:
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
        x-name: CreateTransferRequest
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateTransferRequest'
            example:
              reference: payout_seller_77
              amount: 150000
              currency: NGN
              recipient:
                bankCode: '058'
                bankName: null
                accountNumber: '0123456789'
                accountName: CHUKWU EMEKA JOHN
              narration: Acme Shop settlement
              metadata:
                settlementId: s_77
              sourceWallet: null
        required: true
        x-position: 1
      responses:
        '200':
          description: The transfer, `Pending`.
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
                $ref: '#/components/schemas/ApiResponseOfTransferDto'
              example:
                success: true
                data:
                  id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e0a
                  reference: payout_seller_77
                  batchReference: null
                  sourceWallet: null
                  mode: Test
                  status: Pending
                  amount: 150000
                  currency: NGN
                  fee: 2500
                  recipient:
                    bankCode: '058'
                    bankName: GTBank
                    accountNumber: '0123456789'
                    accountName: CHUKWU EMEKA JOHN
                  narration: Acme Shop settlement
                  metadata:
                    settlementId: s_77
                  gateway: null
                  failureReason: null
                  productId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02
                  organizationId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01
                  createdAt: '2026-10-14T09:30:00+00:00'
                  completedAt: null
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
                  description: A transfer with reference 'payout_seller_77' already exists.
                  value:
                    success: false
                    data: null
                    error:
                      code: duplicate_reference
                      message: >-
                        A transfer with reference 'payout_seller_77' already
                        exists.
                      details: null
        '422':
          description: >-
            The request is well-formed but cannot be carried out. Codes:
            `idempotency_key_reused`, `product_disabled`,
            `transfers_not_available`, `insufficient_balance`,
            `wallet_not_found`, `wallet_not_active`, `currency_mismatch`,
            `wallet_controlled_by_person`.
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
                transfers_not_available:
                  summary: transfers_not_available
                  description: >-
                    Transfers need a balance held by HePaid; this organization
                    settles by direct split.
                  value:
                    success: false
                    data: null
                    error:
                      code: transfers_not_available
                      message: >-
                        Transfers need a balance held by HePaid; this
                        organization settles by direct split.
                      details: null
                insufficient_balance:
                  summary: insufficient_balance
                  description: >-
                    Available: 120000 (minor units); this transfer needs 152500:
                    150000 plus HePaid's fee of 2500.
                  value:
                    success: false
                    data: null
                    error:
                      code: insufficient_balance
                      message: >-
                        Available: 120000 (minor units); this transfer needs
                        152500: 150000 plus HePaid's fee of 2500.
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
                  description: Wallet 'wallet_ada' is Failed and holds no money.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallet_not_active
                      message: Wallet 'wallet_ada' is Failed and holds no money.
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
                wallet_controlled_by_person:
                  summary: wallet_controlled_by_person
                  description: >-
                    Wallet 'wallet_ada' is in its owner's HePaid app; only they
                    can withdraw from it.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallet_controlled_by_person
                      message: >-
                        Wallet 'wallet_ada' is in its owner's HePaid app; only
                        they can withdraw from it.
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
    CreateTransferRequest:
      type: object
      example:
        reference: payout_seller_77
        amount: 150000
        currency: NGN
        recipient:
          bankCode: '058'
          bankName: null
          accountNumber: '0123456789'
          accountName: CHUKWU EMEKA JOHN
        narration: Acme Shop settlement
        metadata:
          settlementId: s_77
        sourceWallet: null
      additionalProperties: false
      required:
        - reference
        - narration
      properties:
        reference:
          type: string
          description: >-
            Your own unique reference for the transfer. Letters, digits and . _
            : - only, up to 100 characters. Unique per product and mode.
          maxLength: 100
          minLength: 0
          pattern: ^[A-Za-z0-9_.:-]+$
          nullable: false
          example: payout_seller_77
        amount:
          type: integer
          description: >-
            What the recipient receives, in minor units, at least 100. HePaid's
            transfer fee, if a rule applies, is taken from your balance on top.
          format: int64
          maximum: 10000000000
          minimum: 100
          example: 150000
        currency:
          type: string
          description: ISO 4217 code. NGN today.
          example: NGN
        recipient:
          $ref: '#/components/schemas/TransferRecipientInput'
          example:
            bankCode: '058'
            bankName: null
            accountNumber: '0123456789'
            accountName: CHUKWU EMEKA JOHN
        narration:
          type: string
          description: What the recipient sees on their statement, up to 100 characters.
          maxLength: 100
          minLength: 0
          nullable: false
          example: Acme Shop settlement
        metadata:
          type: object
          description: >-
            Up to 20 string key/value pairs, returned on the transfer and in
            webhooks.
          nullable: true
          example:
            settlementId: s_77
          additionalProperties:
            type: string
        sourceWallet:
          type: string
          description: >-
            A wallet's reference, to withdraw from that customer's wallet
            instead of your balance. The amount and HePaid's fee then come out
            of the wallet.
          maxLength: 100
          minLength: 0
          nullable: true
          example: null
    ApiResponseOfTransferDto:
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
            - $ref: '#/components/schemas/TransferDto'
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
    TransferRecipientInput:
      type: object
      additionalProperties: false
      required:
        - bankCode
        - accountNumber
        - accountName
      properties:
        bankCode:
          type: string
          description: The bank's code from the banks list.
          maxLength: 20
          minLength: 0
          nullable: false
        bankName:
          type: string
          description: The bank's name, for your records. Optional.
          maxLength: 100
          minLength: 0
          nullable: true
        accountNumber:
          type: string
          description: 'The recipient''s account number: 10 digits for NGN.'
          maxLength: 20
          minLength: 0
          pattern: ^[0-9]{10}$
          nullable: false
        accountName:
          type: string
          description: >-
            The recipient's name exactly as the name enquiry returned it. A name
            the bank does not recognise fails the transfer.
          maxLength: 200
          minLength: 0
          nullable: false
    TransferDto:
      type: object
      description: >-
        Money sent from the organization's balance, or a customer's wallet, to a
        bank account. Amounts in minor units.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the transfer.
          format: guid
        reference:
          type: string
          description: Your reference, unique per product and mode.
        batchReference:
          type: string
          description: The batch this transfer was part of, when it was.
          nullable: true
        sourceWallet:
          type: string
          description: >-
            The wallet the money came from, for withdrawals; null when it came
            from your balance.
          nullable: true
        mode:
          description: Test or Live.
          oneOf:
            - $ref: '#/components/schemas/Mode'
        status:
          description: >-
            Pending until a gateway takes it, Processing while the gateway
            works, then Succeeded, Failed or Reversed.
          oneOf:
            - $ref: '#/components/schemas/TransferStatus'
        amount:
          type: integer
          description: What the recipient receives, in minor units.
          format: int64
        currency:
          type: string
          description: ISO 4217 code.
        fee:
          type: integer
          description: >-
            HePaid's fee for the transfer, in minor units, taken from your
            balance (or the source wallet) on top of the amount when the
            transfer was requested. 0 when no rule applies or the transfer
            failed before it was sent.
          format: int64
        recipient:
          description: Where the money went.
          oneOf:
            - $ref: '#/components/schemas/TransferRecipientDto'
        narration:
          type: string
          description: What the recipient sees on their statement.
        metadata:
          type: object
          description: The key/value pairs you attached.
          nullable: true
          additionalProperties:
            type: string
        gateway:
          type: string
          description: The gateway that sent it, once chosen.
          nullable: true
        failureReason:
          type: string
          description: Why it failed or was reversed, when the gateway said.
          nullable: true
        productId:
          type: string
          description: The product the transfer belongs to.
          format: guid
        organizationId:
          type: string
          description: The organization that owns the product.
          format: guid
        createdAt:
          type: string
          description: When the transfer was requested.
          format: date-time
        completedAt:
          type: string
          description: When it reached its final state.
          format: date-time
          nullable: true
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
    TransferStatus:
      type: string
      description: ''
      x-enumNames:
        - Pending
        - Processing
        - Succeeded
        - Failed
        - Reversed
      enum:
        - Pending
        - Processing
        - Succeeded
        - Failed
        - Reversed
    TransferRecipientDto:
      type: object
      description: Where a transfer goes.
      additionalProperties: false
      properties:
        bankCode:
          type: string
          description: The bank's code from the banks list.
        bankName:
          type: string
          description: The bank's name, when known.
          nullable: true
        accountNumber:
          type: string
          description: The recipient's account number.
        accountName:
          type: string
          description: The recipient's name as the bank knows it.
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