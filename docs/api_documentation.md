# API Documentation

Base URL: `http://localhost:8000/api`
Interactive Swagger UI: `http://localhost:8000/docs`

## Authentication
- JWT Bearer token.
- Login returns `access_token`; include as `Authorization: Bearer <token>`.

### Endpoints
- `POST /api/auth/login` - login (email, password)
- `POST /api/auth/register` - create user (ADMIN only)
- `GET /api/auth/me` - current user

## Users (ADMIN)
- `GET /api/users` (q, page, page_size)
- `POST /api/users`
- `GET /api/users/{id}`
- `PUT /api/users/{id}`
- `DELETE /api/users/{id}`

## Categories
- `GET /api/categories` (q)
- `POST /api/categories` (ADMIN)
- `PUT /api/categories/{id}` (ADMIN)
- `DELETE /api/categories/{id}` (ADMIN)

## Products
- `GET /api/products` (q, category_id, page, page_size)
- `POST /api/products` (ADMIN)
- `GET /api/products/{id}`
- `PUT /api/products/{id}` (ADMIN)
- `DELETE /api/products/{id}` (ADMIN)

## Customers
- `GET /api/customers` (q, page, page_size)
- `POST /api/customers`
- `GET /api/customers/{id}`
- `GET /api/customers/{id}/orders`
- `PUT /api/customers/{id}`
- `DELETE /api/customers/{id}`

## Orders
- `GET /api/orders` (q, status, page, page_size)
- `POST /api/orders` - creates order + items, calculates totals, decrements stock, optional payment
- `GET /api/orders/{id}`
- `PUT /api/orders/{id}` - update status (handles stock/payment side effects)

## Payments
- `GET /api/payments` (status, method, page, page_size)
- `POST /api/payments` (simulated recording)
- `GET /api/payments/{id}`
- `PUT /api/payments/{id}`

## Analytics (warehouse-backed)
- `GET /api/analytics/overview` (period=today|week|month|quarter|year|custom, start_date, end_date)
- `GET /api/analytics/revenue`
- `GET /api/analytics/monthly-sales`
- `GET /api/analytics/top-products` (limit, period)
- `GET /api/analytics/category-revenue`
- `GET /api/analytics/payment-distribution`

## Reports (warehouse-backed)
- `GET /api/reports/sales` (start_date, end_date, group_by=day|week|month|quarter|year)
- `GET /api/reports/revenue` (start_date, end_date)
- `GET /api/reports/products` (start_date, end_date)

## Notes
- All non-auth endpoints require JWT.
- Pagination: `page`, `page_size` on list endpoints.
- Errors return JSON with `detail`.
