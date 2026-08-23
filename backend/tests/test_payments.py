from tests.conftest import auth_headers
from app.models.customer import Customer
from app.models.lead import Lead, LeadStatus


def test_payment_approval_updates_actual_revenue(client, db_session, admin_user, staff_user):
    """Section 18: approved (possibly corrected) amount is added to Lead.actual_revenue."""
    customer = Customer(first_name="Ahmed", phone="+923000000099")
    db_session.add(customer)
    db_session.commit()
    db_session.refresh(customer)

    lead = Lead(customer_id=customer.id, assigned_to=staff_user.id, title="Website", inquiry_text="x", status=LeadStatus.CONVERTED, expected_revenue=300000)
    db_session.add(lead)
    db_session.commit()
    db_session.refresh(lead)

    staff_headers = auth_headers(client, "sara@test.com", "staffpass123")
    submit_resp = client.post("/api/v1/payments", headers=staff_headers, json={"lead_id": lead.id, "amount": 10000, "proof_reference": "WhatsApp proof"})
    assert submit_resp.status_code == 201
    payment_id = submit_resp.json()["id"]

    admin_headers = auth_headers(client, "admin@test.com", "adminpass123")
    approve_resp = client.patch(f"/api/v1/payments/{payment_id}/approve", headers=admin_headers, json={"corrected_amount": 100000})
    assert approve_resp.status_code == 200
    assert approve_resp.json()["amount"] == 100000

    db_session.refresh(lead)
    assert lead.actual_revenue == 100000
