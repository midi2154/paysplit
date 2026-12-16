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

# List an account's credits

> Every transfer into the account, newest first, as transactions. A credit is `Succeeded` once the gateway confirmed it. Works with a public or a secret key.



## OpenAPI

````yaml openapi/product.json GET /v1/virtual-accounts/{reference}/transactions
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
  /v1/virtual-accounts/{reference}/transactions:
    get:
      tags:
        - Virtual accounts
      summary: List an account's credits
      description: >-
        Every transfer into the account, newest first, as transactions. A credit
        is `Succeeded` once the gateway confirmed it. Works with a public or a
        secret key.
      operationId: listVirtualAccountTransactions
      parameters:
        - name: reference
          in: path
          required: true
          description: The reference you gave when creating the account.
          schema:
            type: string
        - name: page
          in: query
          required: true
          description: Page number, from 1.
          schema:
            type: integer
            format: int32
        - name: pageSize
          in: query
          required: true
          description: Transactions per page, 1 to 100.
          schema:
            type: integer
            format: int32
      responses:
        '200':
          description: One page of credits.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfPagedResultOfTransactionDto'
              example:
                success: true
                data:
                  items:
                    - id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e09
                      reference: va-MNFY-04-20261014094500-000170
                      mode: Test
                      status: Succeeded
                      amount: 250000
                      currency: NGN
                      amountPaid: 250000
                      amountRefunded: 0
                      fee: 3750
                      feeBearer: Organization
                      amountDue: 250000
                      customer:
                        email: ada@example.com
                        name: Ada Obi
                      description: Transfer into virtual account wallet_user_42
                      metadata: null
                      checkoutUrl: null
                      paymentMethod: BankTransfer
                      gateway: monnify
                      paidAt: '2026-10-14T09:45:00+00:00'
                      failureReason: null
                      productId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02
                      organizationId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01
                      subscriptionId: null
                      source: VirtualAccount
                      virtualAccountId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e08
                      walletId: null
                      createdAt: '2026-10-14T09:45:00+00:00'
                      sender:
                        accountName: BOLA ADE
                        accountNumber: '0123456789'
                        bankCode: '057'
                        sessionId: '090405261105164834000000000061'
                      feePaidBy: null
                  page: 1
                  pageSize: 25
                  totalCount: 1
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
                  description: No virtual account with reference 'wallet_user_42'.
                  value:
                    success: false
                    data: null
                    error:
                      code: not_found
                      message: No virtual account with reference 'wallet_user_42'.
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
    ApiResponseOfPagedResultOfTransactionDto:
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
            - $ref: '#/components/schemas/PagedResultOfTransactionDto'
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
    PagedResultOfTransactionDto:
      type: object
      additionalProperties: false
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/TransactionDto'
        page:
          type: integer
          format: int32
        pageSize:
          type: integer
          format: int32
        totalCount:
          type: integer
          format: int32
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
    TransactionDto:
      type: object
      description: A payment as products and the console see it. Amounts in minor units.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the payment.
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
            Pending until the gateway confirms, then Succeeded, Failed or
            Abandoned. Refunds move it to PartiallyRefunded or Refunded.
          oneOf:
            - $ref: '#/components/schemas/TransactionStatus'
        amount:
          type: integer
          description: What you asked for, in minor units.
          format: int64
        currency:
          type: string
          description: ISO 4217 code.
        amountPaid:
          type: integer
          description: >-
            What the customer actually paid, in minor units. 0 until the payment
            succeeds.
          format: int64
        amountRefunded:
          type: integer
          description: Total refunded so far, in minor units.
          format: int64
        fee:
          type: integer
          description: >-
            HePaid's fee for this payment, in minor units. Fixed when the
            payment is created when the customer pays it on top; otherwise 0
            until the payment succeeds.
          format: int64
        feeBearer:
          description: >-
            Who pays HePaid's fee: Organization (out of the amount) or Customer
            (on top of it).
          oneOf:
            - $ref: '#/components/schemas/FeeBearer'
        amountDue:
          type: integer
          description: >-
            What the customer must pay, in minor units: the amount, plus the fee
            when the customer bears it.
          format: int64
        customer:
          description: The customer.
          oneOf:
            - $ref: '#/components/schemas/CustomerDto'
        description:
          type: string
          description: What you described the payment as.
          nullable: true
        metadata:
          type: object
          description: The key/value pairs you attached.
          nullable: true
          additionalProperties:
            type: string
        checkoutUrl:
          type: string
          description: >-
            The hosted checkout page to send the customer to. Set only while the
            payment is Pending.
          nullable: true
        paymentMethod:
          type: string
          description: >-
            How the customer paid (Card, BankTransfer, Ussd or DirectDebit),
            once known.
          nullable: true
        gateway:
          type: string
          description: The gateway that processed the payment, once chosen.
          nullable: true
        paidAt:
          type: string
          description: When the gateway confirmed the payment.
          format: date-time
          nullable: true
        failureReason:
          type: string
          description: Why the payment failed, when the gateway said.
          nullable: true
        productId:
          type: string
          description: The product the payment belongs to.
          format: guid
        organizationId:
          type: string
          description: The organization that owns the product.
          format: guid
        subscriptionId:
          type: string
          description: >-
            Set when the payment is the first payment or a renewal of a
            subscription.
          format: guid
          nullable: true
        source:
          description: >-
            Checkout for payments started through the hosted checkout;
            VirtualAccount for money transferred into a virtual account.
          oneOf:
            - $ref: '#/components/schemas/TransactionSource'
        virtualAccountId:
          type: string
          description: >-
            The virtual account the money arrived in, for VirtualAccount
            payments.
          format: guid
          nullable: true
        walletId:
          type: string
          description: >-
            The wallet this payment topped up, when the virtual account funds a
            wallet.
          format: guid
          nullable: true
        createdAt:
          type: string
          description: When the payment was created.
          format: date-time
        sender:
          description: >-
            Who sent the money, on a transfer into a virtual account. In
            webhooks and for secret keys; always null for public keys. Null on
            credits from before this was added.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/TransactionSenderDto'
        feePaidBy:
          description: >-
            On a wallet top-up, who paid HePaid's fee: Recipient (out of the
            top-up) or Organization (from your balance). Null on other payments
            and before the top-up succeeded.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/TopUpFeePayer'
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
    TransactionStatus:
      type: string
      description: ''
      x-enumNames:
        - Pending
        - Succeeded
        - Failed
        - Abandoned
        - PartiallyRefunded
        - Refunded
      enum:
        - Pending
        - Succeeded
        - Failed
        - Abandoned
        - PartiallyRefunded
        - Refunded
    FeeBearer:
      type: string
      description: >-
        Who pays HePaid's fee on a payment: out of the amount (the organization)
        or on top of it (the customer).
      x-enumNames:
        - Organization
        - Customer
      enum:
        - Organization
        - Customer
    CustomerDto:
      type: object
      description: The customer a payment was made for.
      additionalProperties: false
      properties:
        email:
          type: string
          description: The email given when the payment was created.
        name:
          type: string
          description: The name given when the payment was created, if any.
          nullable: true
    TransactionSource:
      type: string
      description: ''
      x-enumNames:
        - Checkout
        - VirtualAccount
        - PaymentRequest
      enum:
        - Checkout
        - VirtualAccount
        - PaymentRequest
    TransactionSenderDto:
      type: object
      description: Who sent a bank transfer, as the gateway reports it.
      additionalProperties: false
      properties:
        accountName:
          type: string
          description: The name on the sending account.
          nullable: true
        accountNumber:
          type: string
          description: >-
            The sending account's number. Masked on a credit HePaid recovered
            because the gateway's webhook never arrived.
          nullable: true
        bankCode:
          type: string
          description: >-
            The sending bank's code, as in the banks list. On a recovered
            credit, the bank's NIP code instead.
          nullable: true
        sessionId:
          type: string
          description: The transfer's session ID.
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