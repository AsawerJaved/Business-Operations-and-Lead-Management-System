from tests.conftest import auth_headers


def test_staff_can_create_task_for_self(client, staff_user):
    headers = auth_headers(client, "sara@test.com", "staffpass123")
    resp = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"name": "Prepare quotation", "deadline": "2030-01-01T00:00:00Z", "urgency": "HIGH"},
    )
    assert resp.status_code == 201
    assert resp.json()["assigned_to"] == staff_user.id


def test_staff_cannot_create_task_for_another_staff(client, staff_user, other_staff_user):
    """Section 20: 'Staff cannot create or assign a task to another Staff member.'"""
    headers = auth_headers(client, "sara@test.com", "staffpass123")
    resp = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"name": "Do this", "deadline": "2030-01-01T00:00:00Z", "assigned_to": other_staff_user.id},
    )
    assert resp.status_code == 403


def test_admin_can_assign_task_to_staff(client, admin_user, staff_user):
    headers = auth_headers(client, "admin@test.com", "adminpass123")
    resp = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"name": "Follow up", "deadline": "2030-01-01T00:00:00Z", "assigned_to": staff_user.id},
    )
    assert resp.status_code == 201
    assert resp.json()["assigned_to"] == staff_user.id
