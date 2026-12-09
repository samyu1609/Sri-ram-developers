from fastapi import APIRouter
from backend.app.api.v1.endpoints import (
    admin_leaders,
    audit,
    company_bank_accounts,
    leader_activation,
    member_onboarding,
    leader_team,
    leader_ops,
    leader_insights,
    construction,
    auth,
    dashboard,
    customers,
    documents,
    employees,
    enquiries,
    financial,
    health,
    land,
    land_allocation,
    meetings,
    membership,
    membership_compat,
    notifications,
    payment_evidence,
    portfolio,
    referrals,
    reports,
    referrals_tree,
    site_visits,
    soil,
    stages,
)

api_router = APIRouter()

api_router.include_router(health.router, prefix="/health", tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication & RBAC"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["Notification Centre"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["Role Dashboards"])
api_router.include_router(land.router, prefix="/land", tags=["Layout Projects & Plot Inventory"])
api_router.include_router(land_allocation.router, prefix="/land-allocation", tags=["Plot Bookings & Conveyance"])
api_router.include_router(stages.router, prefix="/stages", tags=["Stage-Wise Payment Milestones"])
api_router.include_router(financial.router, prefix="/financial", tags=["Financial Receipts & Escrow Ledger"])
api_router.include_router(company_bank_accounts.router, prefix="/financial/company-bank-accounts", tags=["Company Bank Details"])
api_router.include_router(payment_evidence.router, prefix="/financial", tags=["Gateway Callbacks & Payment Evidence"])
api_router.include_router(referrals.router, prefix="/referrals", tags=["Single-Level RERA Channel Partners"])
api_router.include_router(referrals_tree.router, prefix="/referrals", tags=["Compliant Visual Hierarchy Tree"])
api_router.include_router(referrals_tree.router, prefix="/network", tags=["Visual Network Hierarchy"])
api_router.include_router(membership.router, prefix="/membership", tags=["Buyer Profiles & KYC Onboarding"])
api_router.include_router(membership_compat.router, prefix="/membership", tags=["Buyer Profile Compatibility"])
api_router.include_router(customers.router, prefix="/customers", tags=["Customer Profiles & Status"])
api_router.include_router(documents.router, prefix="/documents", tags=["Statutory Approvals & KYC Vault"])
api_router.include_router(soil.router, prefix="/soil", tags=["Geotechnical Soil & Managed Estate Add-ons"])
api_router.include_router(site_visits.router, prefix="/site-visits", tags=["Site Visits"])
api_router.include_router(enquiries.router, prefix="/enquiries", tags=["Enquiries & CRM"])
api_router.include_router(employees.router, prefix="/employees", tags=["Employee Management"])
api_router.include_router(audit.router, prefix="/audit", tags=["Regulatory Audit Logs"])
api_router.include_router(construction.router, prefix="/construction", tags=["Construction & Handover"])
api_router.include_router(admin_leaders.router, prefix="/admin/leaders", tags=["Admin Leader Management"])
api_router.include_router(leader_activation.router, prefix="/leader-activation", tags=["Leader Account Activation"])
api_router.include_router(member_onboarding.public, prefix="/member-registration", tags=["Member Registration (public)"])
api_router.include_router(member_onboarding.leader, prefix="/leader/members", tags=["Leader Customers"])
api_router.include_router(member_onboarding.admin, prefix="/admin/member-registrations", tags=["Admin Member Approval"])
api_router.include_router(member_onboarding.member, prefix="/member", tags=["Member Tree (limited scope)"])
api_router.include_router(leader_team.router, prefix="/leader/team", tags=["Leader Team Drill-down"])
api_router.include_router(portfolio.leader, prefix="/leader/portfolio", tags=["Leader Customer Portfolio"])
api_router.include_router(portfolio.member, prefix="/member/portfolio", tags=["Member Self Portfolio"])
api_router.include_router(portfolio.admin, prefix="/admin/portfolio", tags=["Admin Portfolio Master View"])
api_router.include_router(meetings.admin, prefix="/admin/meetings", tags=["Admin Leader Meetings"])
api_router.include_router(meetings.leader, prefix="/leader/meetings", tags=["Leader Meetings"])
api_router.include_router(leader_ops.admin, prefix="/admin/leader-ops", tags=["Admin Leader Operations (stage, commission, land)"])
api_router.include_router(leader_ops.leader, prefix="/leader/ops", tags=["Leader Stage, Commission & Land"])
api_router.include_router(leader_ops.member, prefix="/member/land", tags=["Member Land Holdings"])
api_router.include_router(leader_insights.admin, prefix="/admin/announcements", tags=["Admin Announcements"])
api_router.include_router(leader_insights.leader, prefix="/leader", tags=["Leader Insights & Announcements"])
api_router.include_router(leader_insights.member, prefix="/member", tags=["Member Announcements"])
api_router.include_router(reports.router, prefix="/reports", tags=["Report Export"])
