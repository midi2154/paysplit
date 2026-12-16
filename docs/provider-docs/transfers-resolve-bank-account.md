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

# Resolve a bank account

> Name enquiry: the name the bank holds for an account number. Call it before a transfer and send the returned name as the recipient's `accountName`. Needs a secret key: some gateways charge for each lookup.



## OpenAPI

````yaml openapi/product.json GET /v1/banks/resolve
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
  /v1/banks/resolve:
    get:
      tags:
        - Transfers
      summary: Resolve a bank account
      description: >-
        Name enquiry: the name the bank holds for an account number. Call it
        before a transfer and send the returned name as the recipient's
        `accountName`. Needs a secret key: some gateways charge for each lookup.
      operationId: resolveBankAccount
      parameters:
        - name: currency
          in: query
          required: true
          description: ISO 4217 code. NGN today.
          schema:
            type: string
        - name: bankCode
          in: query
          required: true
          description: The bank's code from the banks list.
          schema:
            type: string
        - name: accountNumber
          in: query
          required: true
          description: The account number to look up.
          schema:
            type: string
      responses:
        '200':
          description: The account's name.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfResolvedBankAccountDto'
              example:
                success: true
                data:
                  bankCode: '058'
                  accountNumber: '0123456789'
                  accountName: CHUKWU EMEKA JOHN
                  bankName: GTBank
                error: null
        '400':
          description: Bad Request
          content:
            application/problem+json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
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
        '422':
          description: >-
            The request is well-formed but cannot be carried out. Codes:
            `invalid_recipient`, `no_gateway_available`.
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiResponseOfObject'
              examples:
                invalid_recipient:
                  summary: invalid_recipient
                  description: No account matches that bank code and account number.
                  value:
                    success: false
                    data: null
                    error:
                      code: invalid_recipient
                      message: No account matches that bank code and account number.
                      details: null
                no_gateway_available:
                  summary: no_gateway_available
                  description: No gateway can look up NGN bank accounts in Test mode.
                  value:
                    success: false
                    data: null
                    error:
                      code: no_gateway_available
                      message: No gateway can look up NGN bank accounts in Test mode.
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
    ApiResponseOfResolvedBankAccountDto:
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
            - $ref: '#/components/schemas/ResolvedBankAccountDto'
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
    ResolvedBankAccountDto:
      type: object
      description: The answer to a name enquiry.
      additionalProperties: false
      properties:
        bankCode:
          type: string
          description: The bank code asked about.
        accountNumber:
          type: string
          description: The account number asked about.
        accountName:
          type: string
          description: >-
            The name the bank holds for the account. Send it back as the
            recipient's accountName.
        bankName:
          type: string
          description: The bank's name, when the gateway says.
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