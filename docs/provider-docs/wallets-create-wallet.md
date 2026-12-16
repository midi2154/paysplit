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

# Create a wallet

> Opens a wallet for a customer: a balance you hold for them, kept apart from your own balance. HePaid reserves a funding account for it at the gateway; anyone who transfers money to those numbers tops the wallet up and a `wallet.credited` webhook follows. HePaid's fee on a top-up comes from your wallet top-up fee rules (none: free), and `topUpFeePayer` says who pays it: out of the top-up, or from your balance. Withdraw with a transfer that names the wallet as `sourceWallet`.

The customer is found or created by `externalId`, and has at most one open wallet per currency. Send the BVN or NIN in `identity`, or one of each in `identities`: one of the two fields is required, and sending both fields is refused. The numbers are passed to the gateway and not stored. A refused wallet can be created again with the same reference.

Give the customer's `phone` to put the wallet in their HePaid app: when the number and the BVN or NIN match a HePaid account, the customer is asked to accept it, and `wallet.linked` follows when they do. From then on only they can withdraw from it; you can still credit it. If they later delete their HePaid account, `wallet.unlinked` follows and you can withdraw from it again. Without a match they get an SMS invitation to the app.

Needs a secret key and an `Idempotency-Key` header.

> [!TIP]
>
> Show the customer `fundingAccount.accounts[].accountNumber` and `bankName`: whatever they transfer there tops the wallet up,
> and a `wallet.credited` webhook follows with the transaction and the wallet's new balance. To pay out, create a
> [transfer](https://hepaid-docs.tobee.dev/api-reference/transfers/create-transfer.md) with `sourceWallet`.

> [!NOTE]
>
> **Reference.** Anything of letters, digits and `. _ : -`, except a bare UUID such as
> `0192e0a1-0b6c-7a10-8000-0a1b2c3d4e10`: that is the form of HePaid's wallet ids, which other routes accept in its place.
> To use your own UUIDs, add a prefix, such as `user-0192e0a1-…`.

> [!NOTE]
>
> **Top-up fees.** HePaid's fee on a top-up comes from your wallet top-up fee rules, not your payment fee rules; without one,
> top-ups are free. `topUpFeePayer` says who pays it: `Recipient`, the default, takes it out of the top-up. `Organization` takes
> it from your balance so the wallet gets the whole amount; when your balance cannot cover it, that fee comes out of the top-up
> instead. Leave `topUpFeePayer` out to follow your product's setting in the console. The `wallet.credited` webhook's
> `transaction.feePaidBy` says who paid each time.

> [!NOTE]
>
> A wallet's money is the customer's, not yours: it never appears in your balance, your payouts or your report's net. Top-ups
> cannot be refunded; send money back with a withdrawal instead.

> [!NOTE]
>
> **Identity.** Send one of `identity` or `identities`, never both. `identity` takes a single BVN or
> NIN. `identities` is an array of the same shape, with at most one of each:
>
> ```json theme={null}
> "identities": [
>   { "type": "Bvn", "number": "22222222222" },
>   { "type": "Nin", "number": "12345678901" }
> ]
> ```
>
> `fundingAccount.identityType` is then `Both`. Neither field, both fields or two numbers of one type
> return `400 validation_failed`.

> [!NOTE]
>
> **The customer's HePaid app.** Send `customer.phone` to offer the wallet to the customer in the HePaid app. When the number
> and the BVN or NIN match a HePaid account, `link.status` is `Pending` until they accept (`wallet.linked`) or say it is not
> theirs (`wallet.link_declined`); without a match they get an SMS inviting them to the app, and the offer waits for them.
> Once `link.status` is `Active`, only the customer can withdraw: a transfer with this wallet as `sourceWallet` returns
> `wallet_controlled_by_person`. You can still [credit](https://hepaid-docs.tobee.dev/api-reference/wallets/credit-wallet.md) it, for example with salaries.


## OpenAPI

````yaml openapi/product.json POST /v1/wallets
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
  /v1/wallets:
    post:
      tags:
        - Wallets
      summary: Create a wallet
      description: >-
        Opens a wallet for a customer: a balance you hold for them, kept apart
        from your own balance. HePaid reserves a funding account for it at the
        gateway; anyone who transfers money to those numbers tops the wallet up
        and a `wallet.credited` webhook follows. HePaid's fee on a top-up comes
        from your wallet top-up fee rules (none: free), and `topUpFeePayer` says
        who pays it: out of the top-up, or from your balance. Withdraw with a
        transfer that names the wallet as `sourceWallet`.


        The customer is found or created by `externalId`, and has at most one
        open wallet per currency. Send the BVN or NIN in `identity`, or one of
        each in `identities`: one of the two fields is required, and sending
        both fields is refused. The numbers are passed to the gateway and not
        stored. A refused wallet can be created again with the same reference.


        Give the customer's `phone` to put the wallet in their HePaid app: when
        the number and the BVN or NIN match a HePaid account, the customer is
        asked to accept it, and `wallet.linked` follows when they do. From then
        on only they can withdraw from it; you can still credit it. If they
        later delete their HePaid account, `wallet.unlinked` follows and you can
        withdraw from it again. Without a match they get an SMS invitation to
        the app.


        Needs a secret key and an `Idempotency-Key` header.
      operationId: createWallet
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
        x-name: CreateWalletRequest
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateWalletRequest'
            example:
              reference: wallet_ada
              customer:
                email: ada@example.com
                name: Ada Obi
                externalId: user_42
                phone: '08031234567'
              identity:
                type: Bvn
                number: '22222222222'
              identities: null
              accountName: null
              currency: NGN
              preferredBanks: null
              metadata:
                tier: gold
              topUpFeePayer: null
        required: true
        x-position: 1
      responses:
        '200':
          description: The wallet, `Active`, with the funding account numbers.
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
                    available: 0
                    inTransit: 0
                  metadata:
                    tier: gold
                  failureReason: null
                  productId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02
                  organizationId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01
                  createdAt: '2026-10-14T09:30:00+00:00'
                  closedAt: null
                  link: null
                  topUpFeePayer: Recipient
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
            processed. Codes: `idempotency_in_progress`, `duplicate_reference`,
            `customer_has_wallet`, `wallet_in_progress`.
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
                  description: A wallet with reference 'wallet_ada' already exists.
                  value:
                    success: false
                    data: null
                    error:
                      code: duplicate_reference
                      message: A wallet with reference 'wallet_ada' already exists.
                      details: null
                customer_has_wallet:
                  summary: customer_has_wallet
                  description: This customer already has an open NGN wallet.
                  value:
                    success: false
                    data: null
                    error:
                      code: customer_has_wallet
                      message: This customer already has an open NGN wallet.
                      details: null
                wallet_in_progress:
                  summary: wallet_in_progress
                  description: >-
                    Wallet 'wallet_ada' is still being created. Try again in a
                    minute.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallet_in_progress
                      message: >-
                        Wallet 'wallet_ada' is still being created. Try again in
                        a minute.
                      details: null
        '422':
          description: >-
            The request is well-formed but cannot be carried out. Codes:
            `idempotency_key_reused`, `product_disabled`,
            `wallets_not_available`, `no_gateway_available`, `gateway_refused`.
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
                wallets_not_available:
                  summary: wallets_not_available
                  description: >-
                    Wallets need balances held by HePaid; this organization
                    settles by direct split.
                  value:
                    success: false
                    data: null
                    error:
                      code: wallets_not_available
                      message: >-
                        Wallets need balances held by HePaid; this organization
                        settles by direct split.
                      details: null
                no_gateway_available:
                  summary: no_gateway_available
                  description: No gateway can reserve NGN accounts in Test mode.
                  value:
                    success: false
                    data: null
                    error:
                      code: no_gateway_available
                      message: No gateway can reserve NGN accounts in Test mode.
                      details: null
                gateway_refused:
                  summary: gateway_refused
                  description: 'The gateway refused the account: BVN could not be verified.'
                  value:
                    success: false
                    data: null
                    error:
                      code: gateway_refused
                      message: >-
                        The gateway refused the account: BVN could not be
                        verified.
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
        '502':
          description: >-
            The payment gateway could not be reached. Codes:
            `gateway_unavailable`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                gateway_unavailable:
                  summary: gateway_unavailable
                  description: >-
                    The gateway could not reserve an account right now. Try
                    again shortly.
                  value:
                    success: false
                    data: null
                    error:
                      code: gateway_unavailable
                      message: >-
                        The gateway could not reserve an account right now. Try
                        again shortly.
                      details: null
      security:
        - ApiKey: []
components:
  schemas:
    CreateWalletRequest:
      type: object
      example:
        reference: wallet_ada
        customer:
          email: ada@example.com
          name: Ada Obi
          externalId: user_42
          phone: '08031234567'
        identity:
          type: Bvn
          number: '22222222222'
        identities: null
        accountName: null
        currency: NGN
        preferredBanks: null
        metadata:
          tier: gold
        topUpFeePayer: null
      additionalProperties: false
      required:
        - reference
        - customer
      properties:
        reference:
          type: string
          description: >-
            Your own unique reference for the wallet. Letters, digits and . _ :
            - only, up to 100 characters. Unique per product and mode. Not a
            bare

            UUID, which is the form of HePaid's wallet ids: to use your own
            UUIDs, add a prefix, such as `user-0192e0a1-…`.
          maxLength: 100
          minLength: 0
          pattern: ^[A-Za-z0-9_.:-]+$
          nullable: false
          example: wallet_ada
        customer:
          description: Who the wallet is for. One open wallet per customer and currency.
          nullable: false
          example:
            email: ada@example.com
            name: Ada Obi
            externalId: user_42
            phone: '08031234567'
          oneOf:
            - $ref: '#/components/schemas/WalletCustomerInput'
        identity:
          description: >-
            The customer's BVN or NIN, needed to reserve the funding account.
            Send this or `identities`: one is required, and not both. Passed to
            the gateway and never stored.
          nullable: true
          example:
            type: Bvn
            number: '22222222222'
          oneOf:
            - $ref: '#/components/schemas/IdentityInput'
        identities:
          type: array
          description: >-
            The customer's BVN and NIN together, each in the same shape as
            `identity`, with at most one of each. Send this or `identity`: one
            is required, and not both. Passed to the gateway and never stored.
          nullable: true
          example: null
          items:
            $ref: '#/components/schemas/IdentityInput'
        accountName:
          type: string
          description: >-
            The name banks show for the funding account, up to 100 characters.
            Defaults to the customer's name, else the product's.
          maxLength: 100
          minLength: 0
          nullable: true
          example: null
        currency:
          type: string
          description: ISO 4217 code. NGN today.
          example: NGN
        preferredBanks:
          type: array
          description: >-
            Bank codes to reserve funding account numbers at, when the gateway
            offers several. All of the gateway's partner banks when empty.
          nullable: true
          example: null
          items:
            type: string
        metadata:
          type: object
          description: >-
            Up to 20 string key/value pairs, returned on the wallet and in
            webhooks.
          nullable: true
          example:
            tier: gold
          additionalProperties:
            type: string
        topUpFeePayer:
          description: >-
            Who pays HePaid's fee on this wallet's top-ups: Recipient (out of
            the top-up) or Organization (from your balance, so the wallet gets
            the

            whole amount; out of the top-up when your balance cannot cover it).
            Leave it out to follow the product's setting.
          nullable: true
          example: null
          oneOf:
            - $ref: '#/components/schemas/TopUpFeePayer'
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
    WalletCustomerInput:
      type: object
      additionalProperties: false
      required:
        - email
        - externalId
      properties:
        email:
          type: string
          description: >-
            The customer's email, kept on the customer record. The gateway is
            given an address HePaid generates instead.
          format: email
          maxLength: 254
          minLength: 0
          pattern: ^[^@]+@[^@]+$
          nullable: false
        name:
          type: string
          description: The customer's name, if you have it.
          maxLength: 200
          minLength: 0
          nullable: true
        externalId:
          type: string
          description: >-
            Your own id for the customer. Required: a wallet belongs to exactly
            one customer record, whatever their email becomes.
          maxLength: 100
          minLength: 0
          nullable: false
        phone:
          type: string
          description: >-
            The customer's mobile number (e.g. 08012345678 or +2348012345678).
            With it, HePaid offers the wallet to the customer in the HePaid app

            when the number and the BVN or NIN match their HePaid account, and
            invites them to the app otherwise.
          nullable: true
    IdentityInput:
      type: object
      additionalProperties: false
      required:
        - number
      properties:
        type:
          description: >-
            Bvn or Nin. Nigerian gateways need one of them to reserve an
            account.
          oneOf:
            - $ref: '#/components/schemas/IdentityType'
        number:
          type: string
          description: >-
            The 11-digit number. Passed to the gateway and never stored by
            HePaid.
          minLength: 1
          pattern: ^[0-9]{11}$
          nullable: false
    TopUpFeePayer:
      type: string
      description: Who pays HePaid's fee on a wallet top-up.
      x-enumNames:
        - Recipient
        - Organization
      enum:
        - Recipient
        - Organization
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
    IdentityType:
      type: string
      description: ''
      x-enumNames:
        - None
        - Bvn
        - Nin
      enum:
        - None
        - Bvn
        - Nin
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