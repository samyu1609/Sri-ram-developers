"""Phase 20 - customer ownership / service-assignment ledger.

A customer (``MemberRegistration``) is owned by exactly one Leader through ``leader_account_id``. That column
changes ONLY through ``portfolio_service.reassign_customer`` (Admin permission + reason + approval reference),
and every change appends one immutable row here. This is NOT a tree: there is no parent/child between Leaders
and no reward or commission attached to an assignment.
"""
from sqlalchemy import CheckConstraint, Column, DDL, DateTime, ForeignKey, Index, String, Text, event
from backend.app.core.database import Base
from backend.app.models import portfolio_guards
from backend.app.models.base import PortableUUID, UUIDMixin


class CustomerReassignment(Base, UUIDMixin):
    __tablename__ = "customer_reassignments"
    __table_args__ = (
        CheckConstraint("from_leader_id <> to_leader_id", name="ck_reassignment_distinct_leaders"),
        CheckConstraint("length(trim(reason)) >= 10", name="ck_reassignment_reason_len"),
        CheckConstraint("length(trim(approval_reference)) >= 3", name="ck_reassignment_approval_ref"),
        Index("ix_reassign_registration_created", "registration_id", "created_at"),
    )

    # RESTRICT everywhere: neither the customer, the Leaders nor the approving Admin can be deleted
    # out from under the ledger.
    registration_id = Column(PortableUUID, ForeignKey("member_registrations.id", ondelete="RESTRICT"), nullable=False)
    from_leader_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    to_leader_id = Column(PortableUUID, ForeignKey("leader_accounts.id", ondelete="RESTRICT"), nullable=False, index=True)
    reason = Column(Text, nullable=False)
    approval_reference = Column(String(60), nullable=False)
    approved_by = Column(PortableUUID, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True)
    ip_address = Column(String(50), nullable=True)
    # Explicit timestamp set by the service (microsecond resolution so same-second moves stay ordered).
    created_at = Column(DateTime(timezone=True), nullable=False)


def _attach(table, statements, dialect):
    for stmt in statements:
        event.listen(table, "after_create", DDL(stmt).execute_if(dialect=dialect))


_attach(CustomerReassignment.__table__, portfolio_guards.SQLITE, "sqlite")
_attach(CustomerReassignment.__table__, portfolio_guards.POSTGRESQL, "postgresql")
