from tests.conftest import auth_headers


def test_login_success(client, admin_user):
    resp = client.post("/api/v1/auth/login", data={"username": "admin@test.com", "password": "adminpass123"})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


def test_login_wrong_password(client, admin_user):
    resp = client.post("/api/v1/auth/login", data={"username": "admin@test.com", "password": "wrong"})
    assert resp.status_code == 401


def test_get_my_profile_requires_auth(client):
    resp = client.get("/api/v1/users/me")
    assert resp.status_code == 401


def test_get_my_profile(client, staff_user):
    headers = auth_headers(client, "sara@test.com", "staffpass123")
    resp = client.get("/api/v1/users/me", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["email"] == "sara@test.com"


def test_staff_cannot_create_staff_accounts(client, staff_user):
    headers = auth_headers(client, "sara@test.com", "staffpass123")
    resp = client.post(
        "/api/v1/users",
        headers=headers,
        json={"first_name": "New", "last_name": "Person", "email": "new@test.com", "password": "password123"},
    )
    assert resp.status_code == 403
