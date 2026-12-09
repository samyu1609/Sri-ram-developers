from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, get_user_roles, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException, ForbiddenException, NotFoundException
from backend.app.core.roles import ADMIN_ROLES, BACKOFFICE_ROLES, STAFF_ROLES
from backend.app.models.auth import User
from backend.app.models.document_record import DocumentRecord
from backend.app.models.land_allocation import PlotBooking
from backend.app.models.membership import BuyerProfile
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import DocumentRecordCreate, DocumentRecordResponse, DocumentVerifyRequest
from backend.app.services.audit_service import log_audit_event

router = APIRouter()

PUBLIC_APPROVAL_TYPES = {"DTCP", "RERA", "CMDA", "LOCAL_BODY", "LAYOUT_PLAN", "SOIL_TEST", "LEGAL_OPINION"}
BUYER_KYC_TYPES = {"KYC_AADHAAR", "KYC_PAN", "KYC_ADDRESS"}
CONVEYANCE_TYPES = {"SALE_AGREEMENT", "PATTA", "CHITTA", "EC_RECORD", "FMB_SKETCH", "SALE_DEED", "HANDOVER_CERT"}


@router.get("/public-approvals", response_model=APIResponse[List[DocumentRecordResponse]])
def list_verified_approvals(
    doc_type: Optional[str] = None,
    layout_project_id: Optional[UUID] = None,
    db: Session = Depends(get_db),
):
    """Public Approvals Center: Verified statutory DTCP, TNRERA & Layout documents only."""
    query = db.query(DocumentRecord).filter(
        DocumentRecord.is_public.is_(True),
        DocumentRecord.is_verified.is_(True),
    )
    if doc_type:
        query = query.filter(DocumentRecord.document_type == doc_type)
    if layout_project_id:
        query = query.filter(DocumentRecord.layout_project_id == layout_project_id)

    docs = query.order_by(DocumentRecord.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(docs)} verified statutory approval documents",
        data=[DocumentRecordResponse.model_validate(d) for d in docs],
        meta={
            "verification_statement": "Publicly accessible approvals reflect verified DTCP, TNRERA and Local Body sanctions only."
        },
    )


@router.post("/vault", response_model=APIResponse[DocumentRecordResponse], status_code=status.HTTP_201_CREATED)
def upload_vault_document(
    doc_in: DocumentRecordCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Upload KYC, Sale Agreement, Patta/EC, Sale Deed, or DTCP/RERA document into Vault."""
    roles = get_user_roles(current_user)
    is_admin = bool(roles.intersection(ADMIN_ROLES))
    is_backoffice = bool(roles.intersection(BACKOFFICE_ROLES))

    buyer_id = doc_in.buyer_id
    if doc_in.document_type in PUBLIC_APPROVAL_TYPES and doc_in.is_public:
        if not is_admin:
            raise ForbiddenException("Only ADMIN or SUPER_ADMIN may publish public statutory project approvals")
    elif doc_in.document_type in CONVEYANCE_TYPES:
        if not is_backoffice:
            raise ForbiddenException("Only internal backoffice roles may upload Sale Agreements, Patta, EC or Sale Deeds")
    elif doc_in.document_type in BUYER_KYC_TYPES:
        if doc_in.is_public:
            raise AppException("KYC documents must remain private (is_public=False)", status_code=400)
        caller_buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
        if roles.intersection(STAFF_ROLES):
            assigned_buyer = db.query(BuyerProfile).filter(
                BuyerProfile.id == buyer_id,
                BuyerProfile.assigned_staff_id == current_user.id,
            ).first() if buyer_id else None
            if not assigned_buyer:
                raise ForbiddenException("Staff may upload KYC only for customers assigned to them")
            buyer_id = assigned_buyer.id
        elif not is_backoffice:
            if not caller_buyer:
                raise AppException("Create your Buyer Profile before uploading KYC documents", status_code=400)
            if buyer_id and buyer_id != caller_buyer.id:
                raise ForbiddenException("Cannot upload KYC documents to another buyer's vault")
            buyer_id = caller_buyer.id

    if doc_in.booking_id:
        booking = db.query(PlotBooking).filter(PlotBooking.id == doc_in.booking_id).first()
        if not booking:
            raise NotFoundException("Referenced plot booking not found")
        if buyer_id is None:
            buyer_id = booking.buyer_id

    is_public = doc_in.is_public if (is_admin and doc_in.document_type in PUBLIC_APPROVAL_TYPES) else False
    doc = DocumentRecord(
        title=doc_in.title,
        document_type=doc_in.document_type,
        layout_project_id=doc_in.layout_project_id,
        buyer_id=buyer_id,
        booking_id=doc_in.booking_id,
        uploaded_by=current_user.id,
        project_name=doc_in.project_name,
        approval_number=doc_in.approval_number,
        issuing_authority=doc_in.issuing_authority,
        document_date=doc_in.document_date,
        file_url=doc_in.file_url,
        file_size_bytes=doc_in.file_size_bytes,
        is_public=is_public,
        verification_status="VERIFIED" if (is_admin and is_public) else "PENDING",
        is_verified=bool(is_admin and is_public),
        verified_by=current_user.id if (is_admin and is_public) else None,
        description=doc_in.description,
    )
    db.add(doc)
    db.flush()

    log_audit_event(
        db,
        user_id=current_user.id,
        action="DOCUMENT_UPLOAD",
        entity_name="document_records",
        entity_id=doc.id,
        new_values={
            "document_type": doc.document_type,
            "approval_number": doc.approval_number,
            "buyer_id": str(doc.buyer_id) if doc.buyer_id else None,
            "booking_id": str(doc.booking_id) if doc.booking_id else None,
            "is_public": doc.is_public,
        },
    )
    db.commit()
    db.refresh(doc)
    return APIResponse(
        success=True,
        message=f"Document '{doc.title}' added to vault",
        data=DocumentRecordResponse.model_validate(doc),
    )


@router.get("/vault", response_model=APIResponse[List[DocumentRecordResponse]])
def list_vault_documents(
    buyer_id: Optional[UUID] = None,
    booking_id: Optional[UUID] = None,
    layout_project_id: Optional[UUID] = None,
    document_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """List KYC & Conveyance Vault records scoped strictly by ownership and RBAC."""
    roles = get_user_roles(current_user)
    query = db.query(DocumentRecord)

    if not roles.intersection(BACKOFFICE_ROLES):
        if roles.intersection(STAFF_ROLES):
            assigned_buyer_ids = db.query(BuyerProfile.id).filter(BuyerProfile.assigned_staff_id == current_user.id)
            query = query.filter(DocumentRecord.buyer_id.in_(assigned_buyer_ids))
            query = query.filter(~DocumentRecord.document_type.in_(BUYER_KYC_TYPES))
        else:
            caller_buyer = db.query(BuyerProfile).filter(BuyerProfile.user_id == current_user.id).first()
            owned_booking_ids = [
                row[0]
                for row in db.query(PlotBooking.id).filter(PlotBooking.buyer_user_id == current_user.id).all()
            ]
            if caller_buyer and owned_booking_ids:
                query = query.filter(
                    (DocumentRecord.buyer_id == caller_buyer.id)
                    | (DocumentRecord.booking_id.in_(owned_booking_ids))
                )
            elif caller_buyer:
                query = query.filter(DocumentRecord.buyer_id == caller_buyer.id)
            else:
                return APIResponse(success=True, message="Retrieved 0 private vault documents", data=[])

    if buyer_id:
        query = query.filter(DocumentRecord.buyer_id == buyer_id)
    if booking_id:
        query = query.filter(DocumentRecord.booking_id == booking_id)
    if layout_project_id:
        query = query.filter(DocumentRecord.layout_project_id == layout_project_id)
    if document_type:
        query = query.filter(DocumentRecord.document_type == document_type)

    rows = query.order_by(DocumentRecord.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(rows)} vault documents",
        data=[DocumentRecordResponse.model_validate(r) for r in rows],
    )


@router.patch("/vault/{doc_id}/verify", response_model=APIResponse[DocumentRecordResponse])
def verify_vault_document(
    doc_id: UUID,
    body: DocumentVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin/Super Admin: Verify or reject KYC, Patta, EC, Sale Agreement, or Sale Deed."""
    doc = db.query(DocumentRecord).filter(DocumentRecord.id == doc_id).with_for_update().first()
    if not doc:
        raise NotFoundException("Vault document not found")

    old_status = doc.verification_status
    doc.verification_status = body.verification_status
    doc.is_verified = body.verification_status == "VERIFIED"
    doc.verified_by = current_user.id
    if body.description:
        doc.description = body.description

    log_audit_event(
        db,
        user_id=current_user.id,
        action="DOCUMENT_VERIFY",
        entity_name="document_records",
        entity_id=doc.id,
        old_values={"verification_status": old_status, "is_verified": old_status == "VERIFIED"},
        new_values={"verification_status": doc.verification_status, "is_verified": doc.is_verified},
    )
    db.commit()
    db.refresh(doc)
    return APIResponse(
        success=True,
        message=f"Document '{doc.title}' marked {doc.verification_status}",
        data=DocumentRecordResponse.model_validate(doc),
    )
