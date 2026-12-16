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

# List transfers

> The product's transfers in the key's mode, newest first, 25 per page (up to 100). Works with a public or a secret key.



## OpenAPI

````yaml openapi/product.json GET /v1/transfers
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
    get:
      tags:
        - Transfers
      summary: List transfers
      description: >-
        The product's transfers in the key's mode, newest first, 25 per page (up
        to 100). Works with a public or a secret key.
      operationId: listTransfers
      parameters:
        - name: status
          in: query
          description: >-
            Only transfers in this status: Pending, Processing, Succeeded,
            Failed or Reversed.
          schema:
            nullable: true
            allOf:
              - $ref: '#/components/schemas/TransferStatus'
        - name: batch
          in: query
          description: Only transfers of the batch with this reference.
          schema:
            type: string
            nullable: true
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
          description: Transfers per page, 1 to 100.
          schema:
            type: integer
            format: int32
      responses:
        '200':
          description: One page of transfers.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfPagedResultOfTransferDto'
              example:
                success: true
                data:
                  items:
                    - id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e0a
                      reference: payout_seller_77
                      batchReference: null
                      sourceWallet: null
                      mode: Test
                      status: Succeeded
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
                      gateway: monnify
                      failureReason: null
                      productId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e02
                      organizationId: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e01
                      createdAt: '2026-10-14T09:30:00+00:00'
                      completedAt: '2026-10-14T09:30:40+00:00'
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
                  description: No transfer batch with reference 'payouts_2026_10_14'.
                  value:
                    success: false
                    data: null
                    error:
                      code: not_found
                      message: No transfer batch with reference 'payouts_2026_10_14'.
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
    ApiResponseOfPagedResultOfTransferDto:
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
            - $ref: '#/components/schemas/PagedResultOfTransferDto'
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
    PagedResultOfTransferDto:
      type: object
      additionalProperties: false
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/TransferDto'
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