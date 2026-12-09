from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_current_active_user, require_roles
from backend.app.core.database import get_db
from backend.app.core.exceptions import AppException
from backend.app.core.roles import ADMIN_ROLES, ACCOUNTS, SALES_EXEC
from backend.app.models.auth import Role, User
from backend.app.models.employee import Employee
from backend.app.models.enquiry import Enquiry
from backend.app.models.site_visit import SiteVisit
from backend.app.schemas.base import APIResponse
from backend.app.schemas.enterprise import EmployeeCreate, EmployeeResponse
from backend.app.services.audit_service import log_audit_event

router = APIRouter()


@router.get("", response_model=APIResponse[List[EmployeeResponse]])
def list_employees(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin: Overview of registered employees and staff directory."""
    employees = db.query(Employee).order_by(Employee.created_at.desc()).all()
    return APIResponse(
        success=True,
        message=f"Retrieved {len(employees)} employee profiles",
        data=[EmployeeResponse.model_validate(e) for e in employees],
    )


@router.post("", response_model=APIResponse[EmployeeResponse], status_code=status.HTTP_201_CREATED)
def register_employee(
    emp_in: EmployeeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ADMIN_ROLES)),
):
    """Admin: Register user as employee and assign SALES_EXEC or ACCOUNTS role based on department."""
    target_user = db.query(User).filter(User.id == emp_in.user_id).first()
    if not target_user:
        raise AppException("User not found", status_code=404, error_code="USER_NOT_FOUND")

    role_name = ACCOUNTS if emp_in.department.strip().lower() == "accounts" else SALES_EXEC
    dept_role = db.query(Role).filter(Role.name == role_name).first()
    if dept_role and dept_role not in target_user.roles:
        target_user.roles.append(dept_role)

    emp = Employee(**emp_in.model_dump())
    db.add(emp)
    db.flush()
    log_audit_event(
        db,
        user_id=current_user.id,
        action="CREATE",
        entity_name="employees",
        entity_id=emp.id,
        new_values={
            "employee_id_code": emp.employee_id_code,
            "department": emp.department,
            "assigned_role": role_name,
        },
    )
    db.commit()
    db.refresh(emp)
    return APIResponse(
        success=True,
        message="Employee registered successfully",
        data=EmployeeResponse.model_validate(emp),
    )


@router.get("/my-assignments")
def get_my_staff_assignments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Sales executive dashboard: Get leads and site visits assigned to the authenticated employee."""
    enquiries = db.query(Enquiry).filter(Enquiry.assigned_staff_id == current_user.id).all()
    site_visits = db.query(SiteVisit).filter(SiteVisit.assigned_staff_id == current_user.id).all()
    return APIResponse(
        success=True,
        message="Staff assignments loaded",
        data={
            "assigned_enquiries_count": len(enquiries),
            "assigned_site_visits_count": len(site_visits),
            "enquiries": [
                {
                    "id": str(e.id),
                    "prospect_name": e.prospect_name,
                    "prospect_phone": e.prospect_phone,
                    "status": e.status,
                    "interested_project": e.interested_project,
                    "preferred_budget": float(e.preferred_budget) if e.preferred_budget else 0,
                }
                for e in enquiries
            ],
            "site_visits": [
                {
                    "id": str(v.id),
                    "customer_name": v.customer_name,
                    "customer_phone": v.customer_phone,
                    "project_name": v.project_name,
                    "scheduled_datetime": str(v.scheduled_datetime),
                    "status": v.status,
                }
                for v in site_visits
            ],
        },
    )
