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

# List virtual accounts

> The product's virtual accounts in the key's mode, newest first, 25 per page (up to 100). Works with a public or a secret key.



## OpenAPI

````yaml openapi/product.json GET /v1/virtual-accounts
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
    get:
      tags:
        - Virtual accounts
      summary: List virtual accounts
      description: >-
        The product's virtual accounts in the key's mode, newest first, 25 per
        page (up to 100). Works with a public or a secret key.
      operationId: listVirtualAccounts
      parameters:
        - name: customerExternalId
          in: query
          description: Only accounts of the customer with this external id.
          schema:
            type: string
            nullable: true
        - name: status
          in: query
          description: >-
            Only accounts in this status: Pending, Active, Deallocated or
            Failed.
          schema:
            nullable: true
            allOf:
              - $ref: '#/components/schemas/VirtualAccountStatus'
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
          description: Accounts per page, 1 to 100.
          schema:
            type: integer
            format: int32
      responses:
        '200':
          description: One page of accounts.
          content:
            application/json:
              schema:
                $ref: >-
                  #/components/schemas/ApiResponseOfPagedResultOfVirtualAccountDto
              example:
                success: true
                data:
                  items:
                    - id: 0192e0a1-0b6c-7a10-8000-0a1b2c3d4e08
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
    ApiResponseOfPagedResultOfVirtualAccountDto:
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
            - $ref: '#/components/schemas/PagedResultOfVirtualAccountDto'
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
    PagedResultOfVirtualAccountDto:
      type: object
      additionalProperties: false
      properties:
        items:
          type: array
          items:
            $ref: '#/components/schemas/VirtualAccountDto'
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