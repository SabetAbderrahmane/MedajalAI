def test_create_income_expense_reject_negative_delete(client, auth_headers):
    income = client.post("/api/transactions", headers=auth_headers, json={"category": "Income", "amount": 3000, "merchant": "Salary", "date": "2026-05-01"})
    assert income.status_code == 200
    assert income.json()["type"] == "income"

    expense = client.post("/api/transactions", headers=auth_headers, json={"type": "expense", "category": "Food", "amount": 25.5, "merchant": "Lunch", "date": "2026-05-02"})
    assert expense.status_code == 200
    assert expense.json()["amount"] == 25.5

    negative = client.post("/api/transactions", headers=auth_headers, json={"category": "Food", "amount": -5})
    assert negative.status_code == 422

    listed = client.get("/api/transactions", headers=auth_headers)
    assert len(listed.json()) == 2

    deleted = client.delete(f"/api/transactions/{expense.json()['id']}", headers=auth_headers)
    assert deleted.status_code == 200
    assert client.get("/api/transactions", headers=auth_headers).json()[0]["type"] == "income"


def test_list_only_current_user_transactions(client, auth_headers):
    client.post("/api/transactions", headers=auth_headers, json={"category": "Income", "amount": 1000})
    second = client.post("/api/auth/register", json={"fullName": "Other User", "email": "other@example.com", "password": "password123"})
    other_headers = {"Authorization": f"Bearer {second.json()['token']}"}
    assert client.get("/api/transactions", headers=other_headers).json() == []
