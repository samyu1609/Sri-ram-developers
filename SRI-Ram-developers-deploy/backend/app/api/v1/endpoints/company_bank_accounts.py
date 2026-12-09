"""Phase 21 part 3 - company bank details shown to buyers as payment instructions.

Anyone signed in can READ the active accounts (they need them to pay). Only Admin can add or change them, always with
a reason, always audited, and every change notifies the other Admins - a swapped account number is the classic
payment-fraud move, so it is never silent. Nothing is deleted; account number / IFSC cannot be edited."""
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ConflictException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, FINANCE_ROLES
from backend.app.models.auth import User
from backend.app.models.financial import CompanyBankAccount
from backend.app.schemas.base import APIResponse
from backend.app.schemas.company_bank import CompanyBankCreate, CompanyBankResponse, CompanyBankUpdate
from backend.app.services.audit_service import log_audit_event
from backend.app.services.registration_workflow_service import notify_admins

router = APIRouter()
ENTITY = "company_bank_accounts"


def _snapshot(a: CompanyBankAccount) -> dict:
    return {"label": a.label, "bank_name": a.bank_name, "account_number": a.account_number, "ifsc": a.ifsc,
            "upi_id": a.upi_id, "is_active": a.is_active, "is_primary": a.is_primary}


@router.get("")
def list_company_bank_accounts(db: Session = Depends(get_db), user: User = Depends(get_current_active_user)):
    q = db.query(CompanyBankAccount)
    if not get_user_roles(user).intersection(FINANCE_ROLES):
        q = q.filter(CompanyBankAccount.is_active.is_(True))
    rows = q.order_by(CompanyBankAccount.is_primary.desc(), CompanyBankAccount.created_at.asc()).all()
    return APIResponse(success=True, message="Company bank accounts",
                       data=[CompanyBankResponse.model_validate(r) for r in rows])


@router.post("", status_code=status.HTTP_201_CREATED)
def add_company_bank_account(body: CompanyBankCreate, db: Session = Depends(get_db),
                             user: User = Depends(require_roles(ADMIN_ROLES))):
    has_primary = db.query(CompanyBankAccount.id).filter(CompanyBankAccount.is_primary.is_(True)).first() is not None
    make_primary = body.make_primary or not has_primary
    if make_primary:
        db.query(CompanyBankAccount).filter(CompanyBankAccount.is_primary.is_(True)).update({"is_primary": False})
    acct = CompanyBankAccount(
        label=body.label.strip(), account_name=body.account_name.strip(), bank_name=body.bank_name.strip(),
        branch_name=(body.branch_name or "").strip() or None, account_number=body.account_number, ifsc=body.ifsc,
        account_type=body.account_type, upi_id=body.upi_id, purpose=(body.purpose or "").strip() or None,
        is_active=True, is_primary=make_primary, updated_by=user.id)
    try:
        db.add(acct)
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictException("This account number and IFSC are already registered") from exc
    log_audit_event(db, user_id=user.id, action="COMPANY_BANK_ADDED", entity_name=ENTITY, entity_id=acct.id,
                    new_values={**_snapshot(acct), "change_reason": body.change_reason})
    notify_admins(db, "Company bank account added",
                  f"{user.full_name} added '{acct.label}' ({acct.bank_name}, ending {acct.account_number[-4:]}). "
                  f"Reason: {body.change_reason}")
    db.commit()
    db.refresh(acct)
    return APIResponse(success=True, message="Company bank account added", data=CompanyBankResponse.model_validate(acct))


@router.patch("/{account_id}")
def update_company_bank_account(account_id: UUID, body: CompanyBankUpdate, db: Session = Depends(get_db),
                                user: User = Depends(require_roles(ADMIN_ROLES))):
    acct = db.query(CompanyBankAccount).filter(CompanyBankAccount.id == account_id).with_for_update().first()
    if acct is None:
        raise NotFoundException("Company bank account not found")
    before = _snapshot(acct)
    changes = body.model_dump(exclude_unset=True, exclude={"change_reason", "is_primary", "is_active"})
    for key, value in changes.items():
        setattr(acct, key, (value.strip() or None) if isinstance(value, str) else value)

    if body.is_active is False and acct.is_primary and body.is_primary is not False:
        raise AppException("Make another account primary before deactivating the primary account.", 409, "PRIMARY_REQUIRED")
    if body.is_primary is True:
        if body.is_active is False or not acct.is_active:
            raise AppException("An inactive account cannot be primary.", 409, "INACTIVE_PRIMARY")
        db.query(CompanyBankAccount).filter(CompanyBankAccount.id != acct.id,
                                            CompanyBankAccount.is_primary.is_(True)).update({"is_primary": False})
        acct.is_primary = True
    elif body.is_primary is False and acct.is_primary:
        raise AppException("Choose another account as primary instead of clearing this one.", 409, "PRIMARY_REQUIRED")
    if body.is_active is not None:
        acct.is_active = body.is_active
    acct.updated_by = user.id
    db.flush()
    after = _snapshot(acct)
    if after == before and not changes:
        raise AppException("Nothing to change.", 400, "NO_CHANGE")
    log_audit_event(db, user_id=user.id, action="COMPANY_BANK_UPDATED", entity_name=ENTITY, entity_id=acct.id,
                    old_values=before, new_values={**after, "change_reason": body.change_reason})
    notify_admins(db, "Company bank account changed",
                  f"{user.full_name} changed '{acct.label}' (ending {acct.account_number[-4:]}). Reason: {body.change_reason}")
    db.commit()
    db.refresh(acct)
    return APIResponse(success=True, message="Company bank account updated", data=CompanyBankResponse.model_validate(acct))
