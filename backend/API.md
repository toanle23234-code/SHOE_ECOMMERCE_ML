# Backend storefront API

All routes are mounted under `/api`. JSON errors use `{ "success": false, "message": "..." }`.
Checkout and order history require `Authorization: Bearer <token>`. Tokens are opaque,
stored in server memory, expire after eight hours, and become invalid when the server restarts.

## Authentication

- `POST /api/auth/register` — body: `{ "fullName": "Buyer", "email": "buyer@example.com", "password": "at-least-8-characters", "phone": "optional" }`
- `POST /api/auth/login` — body: `{ "email": "buyer@example.com", "password": "..." }`
- Both return HTTP 201 (register) or 200 (login): `{ "success": true, "token": "...", "user": { "userId": 1, "fullName": "Buyer", "email": "buyer@example.com", "role": "customer" } }`.
- `GET /api/auth/me` — requires a bearer token; returns `{ "success": true, "user": { "userId": 1, "fullName": "Buyer", "email": "buyer@example.com", "role": "customer" } }`.

Registration always creates a `customer`; a submitted `role` is ignored. Administrators
must be assigned through the existing database/user administration process.

To grant administrator access to a trusted account after it has registered, run this
statement in the `shoe_ecommerce` database and replace the example email:

```sql
UPDATE dbo.Users
SET Role = N'admin'
WHERE Email = N'admin@example.com' AND IsActive = 1;
```

The account must sign in again after its role changes so the new session reflects the
updated role.

## Customer behavior analytics

- `POST /api/behaviors` records storefront events. Login is optional; when a valid bearer token is supplied, the server associates the event with that authenticated account and ignores any client-supplied user ID. Supported events include `page_view`, `search`, `view_product`, cart, favorite, and checkout actions. `clientEventId` is an optional UUID used to make retries idempotent.
- The frontend temporarily queues failed event requests in tab-scoped `sessionStorage` and retries when connectivity returns. A repeated `clientEventId` returns the original event rather than counting it twice. `purchase` events are server-generated.
- `GET /api/behaviors?days=30&page=1&limit=25` requires an administrator bearer token. `days` accepts 7, 30, 90, or 365. The response includes event totals, top products, recent events, heuristic per-session interest scores, and an `ml` object with training counts/status, model version/time, and scores for active sessions.
- Interest scores are heuristic engagement points, not ML probabilities. Cart/favorite removals reduce net interest; the displayed score is bounded to 0–100. Anonymous sessions remain identified by `sessionId`.
- The backend sends aggregated, de-identified session features to the internal FastAPI service in `machine-learning/ai_service.py`; it does not send names, emails, addresses, or raw behavior records. The service is intended to bind to `127.0.0.1:8000` and requires the shared `AI_SERVICE_API_KEY`.
- `POST /v1/purchase-intent/train-and-score` trains Logistic Regression from closed sessions and scores eligible active sessions. A positive label means the session had an `add_to_cart`, `checkout`, or order-creation event; features are page views, product views, searches, and favorites before the first positive event to avoid target leakage. An order-creation label does not mean payment completed. Fewer than 20 sessions, 3 positive sessions, or 10 negative sessions returns `status: "insufficient_data"` and no scores. Successful training saves a joblib artifact at `machine-learning/artifacts/purchase_intent.joblib` (or `PURCHASE_INTENT_MODEL_PATH`).
- `POST /v1/purchase-intent/predict` loads that saved artifact and scores active sessions without retraining. `GET /health` reports service readiness and whether an artifact exists. Scores are not calibrated purchase probabilities; they indicate the model's relative estimate of cart/checkout/order-creation intent only.
- The admin dashboard refreshes behavior analytics every 30 seconds while open. It refreshes only the behavior endpoint; product and order lists are not polled.

## Checkout and orders

- `GET /api/addresses/default` — requires login; returns the saved address, falling back to the latest order's shipping address for existing accounts, or `null`.
- `POST /api/orders` — requires login. Example body:

  ```json
  {
    "sessionId": "storefront-session-id",
    "recipientName": "Buyer",
    "phone": "0900000000",
    "province": "Province",
    "district": "District",
    "ward": "Ward",
    "addressDetail": "1 Example Street",
    "note": "Optional delivery note",
    "items": [
      { "productId": 12, "quantity": 1, "size": "42", "color": "Black" }
    ]
  }
  ```

  Returns HTTP 201:
  `{ "success": true, "order": { "orderId": 1, "orderCode": "ORD-...", "totalAmount": 100, "orderStatus": "PENDING", "createdAt": "...", "items": [{ "productId": 12, "productName": "...", "image": "...", "size": "42", "color": "Black", "price": 100, "quantity": 1, "subtotal": 100 }] } }`.

  The server uses the authenticated user's ID and SQL product/variant data for prices and
  stock. It creates COD orders only, decrements variant inventory, and saves the submitted
  shipping address as the customer's default in the same SQL transaction as the order and items. `sessionId` must be a non-empty string of at most
  128 characters; quantities are 1–100 and duplicate variants are rejected. `color`
  may be an empty string when the selected SQL variant has no color label.
- `GET /api/orders` — authenticated user's latest orders:
  `{ "success": true, "orders": [{ "orderId": 1, "orderCode": "...", "totalAmount": 100, "orderStatus": "PENDING", "createdAt": "...", "recipientName": "...", "items": [] }] }`.
- `PATCH /api/orders/:id/cancel` — authenticated owner can cancel their own order only while its status is `PENDING`. The operation restores ordered variant stock, changes the order status to `CANCELLED`, and adds `orderStatus: "CANCELLED"` to the order event in one SQL transaction. Orders already confirmed/processing/shipped/delivered or already cancelled cannot be cancelled by this endpoint.
- `GET /api/orders/admin` — same response shape for all orders; administrator only.
  Both list routes accept optional `limit` (default 100, maximum 100).

## Products and administrator access

- Existing `GET /api/products` and `GET /api/products/:id` remain public.
- `GET /api/products/recommendations?sessionId=<session-id>&limit=4` accepts an
  optional bearer token. Anonymous visitors use that session's history; an
  authenticated customer also uses their own last 90 days of history. Positive
  views, favorites, cart additions, checkout, and non-cancelled order items
  increase similarity; removing from favorites/cart steers ranking away from
  similar products. The response includes a compact `preferenceProfile`
  (categories, brands, audience, average price, and signal counts), not personal
  identifiers. If there is no usable history, it falls back to catalog
  rating/review signals. `limit` must be a positive integer and is capped at 20;
  `sessionId` is optional and limited to 128 characters.

  Example response:

  ```json
  {
    "success": true,
    "algorithm": "session_content_similarity",
    "personalized": true,
    "preferenceProfile": {
      "categories": ["Giày chạy bộ"],
      "brands": ["Bước"],
      "audiences": ["men"],
      "averagePrice": 1200000,
      "interactionCount": 4,
      "positiveInteractionCount": 3,
      "negativeInteractionCount": 1
    },
    "products": []
  }
  ```

  This is an explainable content-based baseline, not a trained neural model.
  Recommendation clicks are recorded as `view_product` events with
  `source: "recommendation"`. The endpoint does not use customer names, email,
  or address data.
- Product responses include `audience` (`men`, `women`, `unisex` or `unspecified`). The administrator can set it when creating or updating a product. Existing create requests that omit it default to `unspecified`.
- `POST /api/products`, `PUT /api/products/:id`, and `DELETE /api/products/:id`
  require a bearer token for an administrator.

Passwords are stored as salted Node.js `scrypt` hashes. Sessions are intentionally
process-local and are not shared across multiple backend instances.
