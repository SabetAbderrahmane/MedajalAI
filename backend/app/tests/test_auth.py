def test_register_duplicate_login_and_bad_password(client):
    first = client.post("/api/auth/register", json={"fullName": "Demo User", "email": "demo@example.com", "password": "password123"})
    assert first.status_code == 200
    assert first.json()["token"]

    duplicate = client.post("/api/auth/register", json={"fullName": "Demo User", "email": "demo@example.com", "password": "password123"})
    assert duplicate.status_code == 400

    login = client.post("/api/auth/login", json={"email": "demo@example.com", "password": "password123"})
    assert login.status_code == 200
    assert login.json()["user"]["email"] == "demo@example.com"

    bad = client.post("/api/auth/login", json={"email": "demo@example.com", "password": "wrongpass"})
    assert bad.status_code == 401


def test_protected_route_rejects_missing_token(client):
    response = client.get("/api/transactions")
    assert response.status_code == 401
