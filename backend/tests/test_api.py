from tests.conftest import auth


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_login_and_me(client, admin_token):
    r = client.get("/api/auth/me", headers=auth(admin_token))
    assert r.status_code == 200
    data = r.json()
    assert data["email"] == "admin@erp.com"
    assert data["role"] == "ADMIN"


def test_login_invalid(client):
    r = client.post("/api/auth/login", json={"email": "admin@erp.com", "password": "wrong"})
    assert r.status_code == 401


def test_products_list(client, admin_token):
    r = client.get("/api/products", headers=auth(admin_token))
    assert r.status_code == 200
    body = r.json()
    assert "items" in body
    assert body["total"] >= 1


def test_product_crud(client, admin_token):
    # get a category
    cats = client.get("/api/categories", headers=auth(admin_token)).json()
    cat_id = cats[0]["id"]
    payload = {
        "name": "Test Product X",
        "description": "Test",
        "sku": "TEST-SKU-X1",
        "unit_price": 199.99,
        "stock_quantity": 10,
        "category_id": cat_id,
    }
    r = client.post("/api/products", json=payload, headers=auth(admin_token))
    assert r.status_code == 201
    pid = r.json()["id"]

    r = client.get(f"/api/products/{pid}", headers=auth(admin_token))
    assert r.status_code == 200

    r = client.put(f"/api/products/{pid}", json={"stock_quantity": 25}, headers=auth(admin_token))
    assert r.status_code == 200
    assert r.json()["stock_quantity"] == 25

    r = client.delete(f"/api/products/{pid}", headers=auth(admin_token))
    assert r.status_code == 200


def test_customer_crud(client, admin_token):
    payload = {"full_name": "Test Customer", "email": "test.customer@example.com", "phone": "0912", "address": "Addr", "city": "Manila"}
    r = client.post("/api/customers", json=payload, headers=auth(admin_token))
    assert r.status_code == 201
    cid = r.json()["id"]

    r = client.get(f"/api/customers/{cid}", headers=auth(admin_token))
    assert r.status_code == 200

    r = client.put(f"/api/customers/{cid}", json={"city": "Cebu"}, headers=auth(admin_token))
    assert r.status_code == 200
    assert r.json()["city"] == "Cebu"

    r = client.delete(f"/api/customers/{cid}", headers=auth(admin_token))
    assert r.status_code == 200


def test_create_order_and_analytics(client, admin_token):
    # pick customer and product
    cust = client.get("/api/customers", headers=auth(admin_token)).json()["items"][0]
    prod = client.get("/api/products", headers=auth(admin_token)).json()["items"][0]
    payload = {
        "customer_id": cust["id"],
        "status": "Delivered",
        "discount_amount": 0,
        "notes": "pytest order",
        "payment_method": "Cash",
        "payment_status": "Paid",
        "items": [{"product_id": prod["id"], "quantity": 1}],
    }
    r = client.post("/api/orders", json=payload, headers=auth(admin_token))
    assert r.status_code == 201
    order = r.json()
    assert float(order["total_amount"]) > 0
    assert order["payment"]["payment_status"] == "Paid"

    # list orders
    r = client.get("/api/orders", headers=auth(admin_token))
    assert r.status_code == 200

    # analytics endpoints (warehouse may be stale but endpoints should work)
    r = client.get("/api/analytics/overview", headers=auth(admin_token))
    assert r.status_code == 200
    assert "kpis" in r.json()

    r = client.get("/api/reports/sales?group_by=month", headers=auth(admin_token))
    assert r.status_code == 200
    assert "summary" in r.json()


def test_staff_cannot_access_admin_users(client, staff_token):
    r = client.get("/api/users", headers=auth(staff_token))
    assert r.status_code == 403
