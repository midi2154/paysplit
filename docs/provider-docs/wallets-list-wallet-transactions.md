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

# List a wallet's movements

> The wallet's statement, newest first: top-ups (net of HePaid's fee), withdrawals (with their fee), withdrawals that came back, and corrections, each with the balance right after it. A top-up appears once the gateway confirmed it. Works with a public or a secret key.

> [!NOTE]
>
> `amount` is signed: positive into the wallet, negative out of it. A withdrawal's `amount` includes its `fee`. A
> `WithdrawalReturned` entry gives back both; a `WithdrawalReversed` entry, where the receiving bank sent the money back after it
> arrived, gives back the amount only. A `PersonCredit` entry is money this wallet paid into a person's HePaid wallet,
> with the credit's reference ([people credits](https://hepaid-docs.tobee.dev/api-reference/people/credit-person.md)). A `WalletCredit` entry is money this
> wallet paid into another of your wallets, with the credit's reference ([wallet credits](https://hepaid-docs.tobee.dev/api-reference/wallets/credit-wallet.md)).


## OpenAPI

````yaml openapi/product.json GET /v1/wallets/{reference}/transactions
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
  /v1/wallets/{reference}/transactions:
    get:
      tags:
        - Wallets
      summary: List a wallet's movements
      description: >-
        The wallet's statement, newest first: top-ups (net of HePaid's fee),
        withdrawals (with their fee), withdrawals that came back, and
        corrections, each with the balance right after it. A top-up appears once
        the gateway confirmed it. Works with a public or a secret key.
      operationId: listWalletTransactions
      parameters:
        - name: reference
          in: path
          required: true
          description: The reference you gave when creating the wallet.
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
          description: Entries per page, 1 to 100.
          schema:
            type: integer
            format: int32
      responses:
        '200':
          description: One page of entries.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfPagedResultOfWalletEntryDto'
              example:
                success: true
                data:
                  items:
                    - id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e12
                      type: Withdrawal
                      amount: -102500
                      fee: 2500
                      balanceAfter: 143750
                      description: Transfer withdraw_ada_1 to GTBank 6789
                      reference: withdraw_ada_1
                      createdAt: '2026-10-14T10:30:00+00:00'
                      sender: null
                    - id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e11
                      type: TopUp
                      amount: 246250
                      fee: 3750
                      balanceAfter: 246250
                      description: Payment va-MNFY-04-20261014094500-000171
                      reference: va-MNFY-04-20261014094500-000171
                      createdAt: '2026-10-14T09:45:00+00:00'
                      sender:
                        accountName: BOLA ADE
                        accountNumber: '0123456789'
                        bankCode: '057'
                        sessionId: '090405261105164834000000000061'
                  page: 1
                  pageSize: 25
                  totalCount: 2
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
    ApiResponseOfPagedResultOfWalletEntryDto:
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
            - $ref: '#/components/schemas/PagedResultOfWalletEntryDto'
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
    PagedResultOfWalletEntryDto:
      type: object
      additionalProperties: false
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/WalletEntryDto'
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
    WalletEntryDto:
      type: object
      description: One movement on a wallet.
      additionalProperties: false
      properties:
        id:
          type: string
          description: HePaid's id for the entry.
          format: guid
        type:
          description: >-
            TopUp, Withdrawal, WithdrawalReturned, WithdrawalReversed,
            Adjustment, Credit, MoveIn, MoveOut, Payment, PaymentRefund,
            PersonCredit or WalletCredit. TransferIn and TransferOut appear only
            in the HePaid app.
          oneOf:
            - $ref: '#/components/schemas/WalletEntryType'
        amount:
          type: integer
          description: 'Signed minor units: positive into the wallet, negative out of it.'
          format: int64
        fee:
          type: integer
          description: >-
            HePaid's fee in this movement, in minor units: taken out of a
            top-up, or charged on top of a withdrawal (and given back with it
            when it returns). 0 when none.
          format: int64
        balanceAfter:
          type: integer
          description: The wallet's balance right after this entry, in minor units.
          format: int64
        description:
          type: string
          description: What happened.
        reference:
          type: string
          description: >-
            The transaction's reference for a top-up, a payment or its refund;
            the transfer's for a withdrawal and its return; the credit's for a
            credit or a person credit.
          nullable: true
        createdAt:
          type: string
          description: When the movement was recorded.
          format: date-time
        sender:
          description: >-
            Who sent the money, on a TopUp. For secret keys only; always null
            for public keys and in the HePaid app.
          nullable: true
          oneOf:
            - $ref: '#/components/schemas/TransactionSenderDto'
    WalletEntryType:
      type: string
      description: ''
      x-enumNames:
        - TopUp
        - Withdrawal
        - WithdrawalReturned
        - WithdrawalReversed
        - Adjustment
        - Credit
        - MoveIn
        - MoveOut
        - Payment
        - PaymentRefund
        - TransferIn
        - TransferOut
        - PersonCredit
        - WalletCredit
      enum:
        - TopUp
        - Withdrawal
        - WithdrawalReturned
        - WithdrawalReversed
        - Adjustment
        - Credit
        - MoveIn
        - MoveOut
        - Payment
        - PaymentRefund
        - TransferIn
        - TransferOut
        - PersonCredit
        - WalletCredit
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