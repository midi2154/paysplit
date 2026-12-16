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

# Create a virtual account

> Reserves a bank account number for a customer. Anyone who transfers money to it pays the customer: each transfer becomes a transaction with `source: VirtualAccount`, your fee rules apply, your balance is credited and a `virtual_account.credited` webhook follows with the transaction and the account.

The account stays with the gateway that reserved it. Nigerian gateways need the customer's BVN or NIN: send one in `identity`, or one of each in `identities`, not both fields. HePaid passes them through and keeps only which ones were given. The gateway is given an address HePaid generates for the customer instead of their email, since Monnify allows one reserved account per email; the email stays on the customer record.

To hold money for the customer instead of collecting it for yourself, create a wallet.

Needs a secret key and an `Idempotency-Key` header.

> [!TIP]
>
> Money sent to the account arrives as a transaction with `source: VirtualAccount` and a `virtual_account.credited` webhook.
> Show the customer the `accounts[].accountNumber` and `bankName`; they can pay in from any bank app.


## OpenAPI

````yaml openapi/product.json POST /v1/virtual-accounts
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
  /v1/virtual-accounts:
    post:
      tags:
        - Virtual accounts
      summary: Create a virtual account
      description: >-
        Reserves a bank account number for a customer. Anyone who transfers
        money to it pays the customer: each transfer becomes a transaction with
        `source: VirtualAccount`, your fee rules apply, your balance is credited
        and a `virtual_account.credited` webhook follows with the transaction
        and the account.


        The account stays with the gateway that reserved it. Nigerian gateways
        need the customer's BVN or NIN: send one in `identity`, or one of each
        in `identities`, not both fields. HePaid passes them through and keeps
        only which ones were given. The gateway is given an address HePaid
        generates for the customer instead of their email, since Monnify allows
        one reserved account per email; the email stays on the customer record.


        To hold money for the customer instead of collecting it for yourself,
        create a wallet.


        Needs a secret key and an `Idempotency-Key` header.
      operationId: createVirtualAccount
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
        x-name: CreateVirtualAccountRequest
        description: ''
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/CreateVirtualAccountRequest'
            example:
              reference: wallet_user_42
              customer:
                email: ada@example.com
                name: Ada Obi
                externalId: user_42
              accountName: Acme Shop - Ada Obi
              currency: NGN
              identity:
                type: Bvn
                number: '22222222222'
              identities: null
              preferredBanks: null
              metadata:
                walletId: w_42
        required: true
        x-position: 1
      responses:
        '200':
          description: The account, `Active`, with the numbers to pay into.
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
                $ref: '#/components/schemas/ApiResponseOfVirtualAccountDto'
              example:
                success: true
                data:
                  id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e08
                  reference: wallet_user_42
                  mode: Test
                  status: Active
                  currency: NGN
                  accountName: Acme Shop - Ada Obi
                  customer:
                    id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e07
                    email: ada@example.com
                    name: Ada Obi
                    externalId: user_42
                    phone: null
                  accounts:
                    - bankCode: '50515'
                      bankName: Moniepoint Microfinance Bank
                      accountNumber: '6254727989'
                      accountName: Acme Shop - Ada Obi
                  identityType: Bvn
                  gateway: monnify
                  metadata:
                    walletId: w_42
                  failureReason: null
                  productId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02
                  organizationId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01
                  createdAt: '2026-10-14T09:30:00+00:00'
                  deallocatedAt: null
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
                    A virtual account with reference 'wallet_user_42' already
                    exists.
                  value:
                    success: false
                    data: null
                    error:
                      code: duplicate_reference
                      message: >-
                        A virtual account with reference 'wallet_user_42'
                        already exists.
                      details: null
        '422':
          description: >-
            The request is well-formed but cannot be carried out. Codes:
            `idempotency_key_reused`, `product_disabled`,
            `virtual_accounts_not_available_for_split`, `no_gateway_available`,
            `identity_required`, `gateway_refused`.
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
                virtual_accounts_not_available_for_split:
                  summary: virtual_accounts_not_available_for_split
                  description: >-
                    Virtual accounts are not available to organizations on
                    direct split settlement.
                  value:
                    success: false
                    data: null
                    error:
                      code: virtual_accounts_not_available_for_split
                      message: >-
                        Virtual accounts are not available to organizations on
                        direct split settlement.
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
                identity_required:
                  summary: identity_required
                  description: >-
                    This gateway needs the customer's BVN or NIN to reserve an
                    account.
                  value:
                    success: false
                    data: null
                    error:
                      code: identity_required
                      message: >-
                        This gateway needs the customer's BVN or NIN to reserve
                        an account.
                      details: null
                gateway_refused:
                  summary: gateway_refused
                  description: >-
                    The gateway refused the account: You cannot reserve more
                    than 1 account(s) for a customer.
                  value:
                    success: false
                    data: null
                    error:
                      code: gateway_refused
                      message: >-
                        The gateway refused the account: You cannot reserve more
                        than 1 account(s) for a customer.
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
    CreateVirtualAccountRequest:
      type: object
      example:
        reference: wallet_user_42
        customer:
          email: ada@example.com
          name: Ada Obi
          externalId: user_42
        accountName: Acme Shop - Ada Obi
        currency: NGN
        identity:
          type: Bvn
          number: '22222222222'
        identities: null
        preferredBanks: null
        metadata:
          walletId: w_42
      additionalProperties: false
      required:
        - reference
        - customer
      properties:
        reference:
          type: string
          description: >-
            Your own unique reference for the account, such as a wallet id.
            Letters, digits and . _ : - only, up to 100 characters. Unique per
            product and mode.
          maxLength: 100
          minLength: 0
          pattern: ^[A-Za-z0-9_.:-]+$
          nullable: false
          example: wallet_user_42
        customer:
          description: >-
            Who the account is for. Give an externalId so the customer shares
            one record with their subscriptions.
          nullable: false
          example:
            email: ada@example.com
            name: Ada Obi
            externalId: user_42
          oneOf:
            - $ref: '#/components/schemas/CustomerInputWithId'
        accountName:
          type: string
          description: >-
            The name banks show for the account, up to 100 characters. Defaults
            to the customer's name, else the product's.
          maxLength: 100
          minLength: 0
          nullable: true
          example: Acme Shop - Ada Obi
        currency:
          type: string
          description: ISO 4217 code. NGN today.
          example: NGN
        identity:
          description: >-
            The customer's BVN or NIN. Required by Nigerian gateways, here or in
            `identities`; `identity_required` says when both are missing. Send
            this or `identities`, not both.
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
            `identity`, with at most one of each. Send this or `identity`, not
            both.
          nullable: true
          example: null
          items:
            $ref: '#/components/schemas/IdentityInput'
        preferredBanks:
          type: array
          description: >-
            Bank codes to reserve numbers at, when the gateway offers several.
            All of the gateway's partner banks when empty.
          nullable: true
          example: null
          items:
            type: string
        metadata:
          type: object
          description: >-
            Up to 20 string key/value pairs, returned on the account and in
            webhooks.
          nullable: true
          example:
            walletId: w_42
          additionalProperties:
            type: string
    ApiResponseOfVirtualAccountDto:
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
            - $ref: '#/components/schemas/VirtualAccountDto'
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
    CustomerInputWithId:
      type: object
      additionalProperties: false
      required:
        - email
      properties:
        email:
          type: string
          description: The customer's email. The gateway shows it on receipts.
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
            Your own id for the customer, so repeat subscriptions share one
            customer record.
          maxLength: 100
          minLength: 0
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
    VirtualAccountDto:
      type: object
      description: >-
        A bank account number reserved for one customer. Transfers into it
        become transactions.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the virtual account.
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
            Pending while the gateway reserves it, then Active. Deallocated once
            closed; Failed when the gateway refused it.
          oneOf:
            - $ref: '#/components/schemas/VirtualAccountStatus'
        currency:
          type: string
          description: ISO 4217 code.
        accountName:
          type: string
          description: The name banks show for the account.
        customer:
          description: The customer the account belongs to.
          oneOf:
            - $ref: '#/components/schemas/SubscriptionCustomerDto'
        accounts:
          type: array
          description: The account numbers to pay into, one per partner bank.
          items:
            $ref: '#/components/schemas/VirtualAccountNumberDto'
        identityType:
          description: >-
            Which identity numbers were last given for the account: None, Bvn,
            Nin or Both. The numbers themselves are not kept.
          oneOf:
            - $ref: '#/components/schemas/VirtualAccountIdentity'
        gateway:
          type: string
          description: The gateway holding the account.
        metadata:
          type: object
          description: The key/value pairs you attached.
          nullable: true
          additionalProperties:
            type: string
        failureReason:
          type: string
          description: Why the gateway refused the account, when it did.
          nullable: true
        productId:
          type: string
          description: The product the account belongs to.
          format: guid
        organizationId:
          type: string
          description: The organization that owns the product.
          format: guid
        createdAt:
          type: string
          description: When the account was requested.
          format: date-time
        deallocatedAt:
          type: string
          description: When the account was closed.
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
    VirtualAccountStatus:
      type: string
      description: ''
      x-enumNames:
        - Pending
        - Active
        - Deallocated
        - Failed
      enum:
        - Pending
        - Active
        - Deallocated
        - Failed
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