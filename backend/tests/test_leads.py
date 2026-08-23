from tests.conftest import auth_headers
from app.models.customer import Customer
from app.models.lead import Lead, LeadStatus


def _make_customer(db_session, phone="+923000000001"):
    customer = Customer(first_name="Ahmed", last_name="Khan", phone=phone)
    db_session.add(customer)
    db_session.commit()
    db_session.refresh(customer)
    return customer


def test_lowest_workload_auto_assignment(client, db_session, admin_user, staff_user, other_staff_user):
    """Section 8: new leads go to the staff member with the fewest active leads."""
    customer = _make_customer(db_session)
    # Give staff_user (Sara) one active lead already so other_staff_user (Ahmad, 0 leads) should win next.
    existing_lead = Lead(customer_id=customer.id, assigned_to=staff_user.id, title="Existing", inquiry_text="x", status=LeadStatus.NEW)
    db_session.add(existing_lead)
    db_session.commit()

    headers = auth_headers(client, "admin@test.com", "adminpass123")
    resp = client.post(
        "/api/v1/leads",
        headers=headers,
        json={"customer_id": customer.id, "title": "New project", "inquiry_text": "Need a website"},
    )
    assert resp.status_code == 201
    assert resp.json()["assigned_to"] == other_staff_user.id


def test_staff_cannot_access_unassigned_lead(client, db_session, staff_user, other_staff_user):
    """Section 9: staff can only access leads assigned to them."""
    customer = _make_customer(db_session)
    lead = Lead(customer_id=customer.id, assigned_to=other_staff_user.id, title="Not yours", inquiry_text="x", status=LeadStatus.NEW)
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)

    headers = auth_headers(client, "sara@test.com", "staffpass123")
    resp = client.get(f"/api/v1/leads/{lead.id}", headers=headers)
    assert resp.status_code == 403


def test_staff_cannot_reassign_lead(client, db_session, staff_user, other_staff_user):
    """Section 8.2: staff cannot reassign leads (Admin-only endpoint)."""
    customer = _make_customer(db_session)
    lead = Lead(customer_id=customer.id, assigned_to=staff_user.id, title="Mine", inquiry_text="x", status=LeadStatus.NEW)
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)

    headers = auth_headers(client, "sara@test.com", "staffpass123")
    resp = client.patch(f"/api/v1/leads/{lead.id}/assign", headers=headers, json={"assigned_to": other_staff_user.id})
    assert resp.status_code == 403
