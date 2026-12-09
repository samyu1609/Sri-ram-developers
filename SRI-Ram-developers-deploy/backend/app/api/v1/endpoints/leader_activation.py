"""Phase 18 - public Leader activation (token based, no login). /api/v1/leader-activation"""
from typing import Optional
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from backend.app.core.database import get_db
from backend.app.schemas.base import APIResponse
from backend.app.schemas.leader import ActivationComplete, ActivationDetailsConfirm, ActivationInspect, ActivationOtpVerify
from backend.app.services import leader_service as svc

router = APIRouter()


def _ip(request: Request) -> Optional[str]:
    return request.client.host if request.client else None


@router.post("/inspect")
def inspect(body: ActivationInspect, request: Request, db: Session = Depends(get_db)):
    """Validate a link and show who it is for, without consuming it. POST keeps the token out of URLs/logs."""
    return APIResponse(success=True, message="Activation link is valid", data=svc.inspect_activation(db, body.token, _ip(request)))


@router.post("/otp/send")
def send_mobile_otp(body: ActivationInspect, request: Request, db: Session = Depends(get_db)):
    return APIResponse(success=True, message="Mobile verification code sent", data=svc.issue_activation_mobile_otp(db, body.token, _ip(request)))


@router.post("/otp/verify")
def verify_mobile_otp(body: ActivationOtpVerify, request: Request, db: Session = Depends(get_db)):
    return APIResponse(success=True, message="Mobile number verified", data=svc.verify_activation_mobile_otp(db, body.token, body.code, _ip(request)))


@router.post("/email-code/send")
def send_email_code(body: ActivationInspect, request: Request, db: Session = Depends(get_db)):
    return APIResponse(success=True, message="E-mail verification code sent", data=svc.issue_activation_email_code(db, body.token, _ip(request)))


@router.post("/email-code/verify")
def verify_email_code(body: ActivationOtpVerify, request: Request, db: Session = Depends(get_db)):
    return APIResponse(success=True, message="E-mail address verified", data=svc.verify_activation_email_code(db, body.token, body.code, _ip(request)))


@router.post("/details/confirm")
def confirm_details(body: ActivationDetailsConfirm, request: Request, db: Session = Depends(get_db)):
    payload = body.model_dump(exclude={"token", "confirmed"}, exclude_none=True)
    return APIResponse(success=True, message="Personal details confirmed", data=svc.confirm_activation_details(db, body.token, payload, _ip(request)))


@router.post("/complete")
def complete(body: ActivationComplete, request: Request, db: Session = Depends(get_db)):
    data = svc.complete_activation(db, body.token, body.password, body.confirm_password, _ip(request))
    return APIResponse(success=True, message="Account activated. You can now sign in with your Login ID and new password.", data=data)
