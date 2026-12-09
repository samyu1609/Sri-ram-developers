"""rera_compliant_estate_erp

Revision ID: 7b3c9e1a4f20
Revises: 250a51d4ed8d
Create Date: 2026-12-01 13:10:00.000000

Refactor schema from multi-level referral / membership scheme into a
RERA-compliant Real Estate & Managed Farmland Estate ERP.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "7b3c9e1a4f20"
down_revision: Union[str, None] = "250a51d4ed8d"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PortableJSON = sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql")


def _inspector():
    return sa.inspect(op.get_bind())


def _create_table_if_missing(name, *elements, **kwargs):
    """Allow recovery when the physical schema is ahead of Alembic's stamp."""
    if name not in _inspector().get_table_names():
        op.create_table(name, *elements, **kwargs)


def _add_column_if_missing(table, column):
    if table in _inspector().get_table_names() and column.name not in {
        item["name"] for item in _inspector().get_columns(table)
    }:
        op.add_column(table, column)


def _create_index_if_missing(name, table, columns, **kwargs):
    if table not in _inspector().get_table_names():
        return
    existing = {item["name"] for item in _inspector().get_indexes(table)}
    existing |= {item.get("name") for item in _inspector().get_unique_constraints(table)}
    if name not in existing:
        op.create_index(name, table, columns, **kwargs)


def _create_foreign_key(name, source, target, local_columns, remote_columns, **kwargs):
    """Create a foreign key portably; SQLite uses a data-copying batch rebuild."""
    if source not in _inspector().get_table_names():
        return
    if any(item.get("name") == name for item in _inspector().get_foreign_keys(source)):
        return
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table(source, recreate="always") as batch:
            batch.create_foreign_key(name, target, local_columns, remote_columns, **kwargs)
    else:
        op.create_foreign_key(name, source, target, local_columns, remote_columns, **kwargs)


def _create_unique_constraint(name, table, columns):
    """Create a unique constraint portably without dropping any source column."""
    if table not in _inspector().get_table_names():
        return
    if any(item.get("name") == name for item in _inspector().get_unique_constraints(table)):
        return
    if op.get_bind().dialect.name == "sqlite":
        with op.batch_alter_table(table, recreate="always") as batch:
            batch.create_unique_constraint(name, columns)
    else:
        op.create_unique_constraint(name, table, columns)


def upgrade() -> None:
    # Preserve all legacy membership, hierarchy, and commission records. New ERP tables are additive.




    # 2. Create Layout Projects (DTCP + TNRERA Sanctioned Master Layouts)
    _create_table_if_missing(
        "layout_projects",
        sa.Column("project_code", sa.String(length=50), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("project_type", sa.String(length=50), nullable=False, server_default="RESIDENTIAL_LAYOUT"),
        sa.Column("dtcp_approval_number", sa.String(length=100), nullable=False),
        sa.Column("tnrera_registration_number", sa.String(length=100), nullable=False),
        sa.Column("village", sa.String(length=120), nullable=False),
        sa.Column("taluk", sa.String(length=100), nullable=False, server_default="Perundurai"),
        sa.Column("district", sa.String(length=100), nullable=False, server_default="Erode"),
        sa.Column("state", sa.String(length=100), nullable=False, server_default="Tamil Nadu"),
        sa.Column("survey_numbers", sa.String(length=255), nullable=False),
        sa.Column("location", sa.String(length=255), nullable=False),
        sa.Column("total_extent_acres", sa.Numeric(precision=8, scale=2), nullable=True),
        sa.Column("layout_plan_url", sa.String(length=500), nullable=True),
        sa.Column("google_maps_url", sa.String(length=500), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_layout_projects_id"), "layout_projects", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_layout_projects_project_code"), "layout_projects", ["project_code"], unique=True)
    _create_index_if_missing(op.f("ix_layout_projects_name"), "layout_projects", ["name"], unique=True)
    _create_index_if_missing(op.f("ix_layout_projects_dtcp_approval_number"), "layout_projects", ["dtcp_approval_number"], unique=False)
    _create_index_if_missing(op.f("ix_layout_projects_tnrera_registration_number"), "layout_projects", ["tnrera_registration_number"], unique=False)
    _create_index_if_missing(op.f("ix_layout_projects_village"), "layout_projects", ["village"], unique=False)

    # 3. Add ERP plot fields without removing legacy columns. Existing rows keep their old values.
    _add_column_if_missing("land_records", sa.Column("layout_project_id", sa.Uuid(), nullable=True))
    _add_column_if_missing("land_records", sa.Column("area_sqft", sa.Numeric(precision=12, scale=2), nullable=True))
    _add_column_if_missing("land_records", sa.Column("facing_direction", sa.String(length=30), nullable=False, server_default="EAST"))
    _add_column_if_missing("land_records", sa.Column("plot_dimensions", sa.String(length=100), nullable=False, server_default="30 x 40 ft"))
    _add_column_if_missing("land_records", sa.Column("road_width_ft", sa.Numeric(precision=5, scale=2), nullable=False, server_default="30.00"))
    _add_column_if_missing("land_records", sa.Column("total_price", sa.Numeric(precision=14, scale=2), nullable=True))
    _add_column_if_missing("land_records", sa.Column("water_facility", sa.Boolean(), nullable=False, server_default=sa.true()))
    _add_column_if_missing("land_records", sa.Column("electricity_facility", sa.Boolean(), nullable=False, server_default=sa.true()))
    _add_column_if_missing("land_records", sa.Column("nearby_landmarks", sa.Text(), nullable=True))
    _add_column_if_missing("land_records", sa.Column("site_photo_url", sa.String(length=500), nullable=True))
    _add_column_if_missing("land_records", sa.Column("latitude", sa.Numeric(precision=9, scale=6), nullable=True))
    _add_column_if_missing("land_records", sa.Column("longitude", sa.Numeric(precision=9, scale=6), nullable=True))
    _add_column_if_missing("land_records", sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.false()))
    _create_foreign_key(
        "fk_land_records_layout_project",
        "land_records",
        "layout_projects",
        ["layout_project_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    _create_index_if_missing(op.f("ix_land_records_layout_project_id"), "land_records", ["layout_project_id"], unique=False)
    _create_unique_constraint("uq_layout_plot_number", "land_records", ["layout_project_id", "plot_number"])

    # 4. Create Plot Buyer Profiles (replaces subscriptions / memberships)
    _create_table_if_missing(
        "buyer_profiles",
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("buyer_code", sa.String(length=50), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("father_or_spouse_name", sa.String(length=150), nullable=False),
        sa.Column("dob", sa.Date(), nullable=True),
        sa.Column("occupation", sa.String(length=100), nullable=True),
        sa.Column("mobile_number", sa.String(length=20), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column("city", sa.String(length=100), nullable=False, server_default="Perundurai"),
        sa.Column("taluk", sa.String(length=100), nullable=False, server_default="Perundurai"),
        sa.Column("district", sa.String(length=100), nullable=False, server_default="Erode"),
        sa.Column("state", sa.String(length=100), nullable=False, server_default="Tamil Nadu"),
        sa.Column("pincode", sa.String(length=12), nullable=True),
        sa.Column("aadhaar_number", sa.String(length=20), nullable=False),
        sa.Column("pan_number", sa.String(length=20), nullable=True),
        sa.Column("bank_name", sa.String(length=100), nullable=True),
        sa.Column("bank_account_number", sa.String(length=50), nullable=True),
        sa.Column("bank_ifsc", sa.String(length=20), nullable=True),
        sa.Column("bank_branch", sa.String(length=100), nullable=True),
        sa.Column("co_applicant_name", sa.String(length=150), nullable=True),
        sa.Column("co_applicant_relationship", sa.String(length=50), nullable=True),
        sa.Column("nominee_name", sa.String(length=150), nullable=True),
        sa.Column("nominee_relationship", sa.String(length=50), nullable=True),
        sa.Column("kyc_status", sa.String(length=30), nullable=False, server_default="PENDING"),
        sa.Column("verified_by", sa.Uuid(), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("kyc_notes", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["verified_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_buyer_profiles_id"), "buyer_profiles", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_buyer_profiles_user_id"), "buyer_profiles", ["user_id"], unique=True)
    _create_index_if_missing(op.f("ix_buyer_profiles_buyer_code"), "buyer_profiles", ["buyer_code"], unique=True)
    _create_index_if_missing(op.f("ix_buyer_profiles_mobile_number"), "buyer_profiles", ["mobile_number"], unique=True)
    _create_index_if_missing(op.f("ix_buyer_profiles_email"), "buyer_profiles", ["email"], unique=False)
    _create_index_if_missing(op.f("ix_buyer_profiles_aadhaar_number"), "buyer_profiles", ["aadhaar_number"], unique=False)
    _create_index_if_missing(op.f("ix_buyer_profiles_pan_number"), "buyer_profiles", ["pan_number"], unique=False)
    _create_index_if_missing(op.f("ix_buyer_profiles_kyc_status"), "buyer_profiles", ["kyc_status"], unique=False)

    # 5. Create Single-Level RERA Channel Partners
    _create_table_if_missing(
        "channel_partners",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("partner_code", sa.String(length=50), nullable=False),
        sa.Column("rera_registration_number", sa.String(length=100), nullable=False),
        sa.Column("rera_valid_until", sa.Date(), nullable=True),
        sa.Column("agency_name", sa.String(length=150), nullable=True),
        sa.Column("pan_number", sa.String(length=20), nullable=False),
        sa.Column("gst_number", sa.String(length=30), nullable=True),
        sa.Column("bank_name", sa.String(length=100), nullable=True),
        sa.Column("bank_account_number", sa.String(length=50), nullable=True),
        sa.Column("bank_ifsc", sa.String(length=20), nullable=True),
        sa.Column("default_brokerage_rate", sa.Numeric(precision=4, scale=2), nullable=False, server_default="2.50"),
        sa.Column("verification_status", sa.String(length=30), nullable=False, server_default="PENDING"),
        sa.Column("verified_by", sa.Uuid(), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("default_brokerage_rate >= 2.00 AND default_brokerage_rate <= 5.00", name="ck_channel_partner_rate_bounds"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["verified_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_channel_partners_id"), "channel_partners", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_channel_partners_user_id"), "channel_partners", ["user_id"], unique=True)
    _create_index_if_missing(op.f("ix_channel_partners_partner_code"), "channel_partners", ["partner_code"], unique=True)
    _create_index_if_missing(op.f("ix_channel_partners_rera_registration_number"), "channel_partners", ["rera_registration_number"], unique=True)
    _create_index_if_missing(op.f("ix_channel_partners_pan_number"), "channel_partners", ["pan_number"], unique=False)
    _create_index_if_missing(op.f("ix_channel_partners_verification_status"), "channel_partners", ["verification_status"], unique=False)

    # 6. Create Direct Plot Bookings with DB-level single-active-booking partial unique index
    _create_table_if_missing(
        "plot_bookings",
        sa.Column("booking_number", sa.String(length=50), nullable=False),
        sa.Column("plot_id", sa.Uuid(), nullable=False),
        sa.Column("buyer_id", sa.Uuid(), nullable=False),
        sa.Column("buyer_user_id", sa.Uuid(), nullable=False),
        sa.Column("channel_partner_id", sa.Uuid(), nullable=True),
        sa.Column("sales_exec_id", sa.Uuid(), nullable=True),
        sa.Column("booking_status", sa.String(length=40), nullable=False, server_default="BLOCKED"),
        sa.Column("blocked_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("booking_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("agreed_total_price", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("total_paid_amount", sa.Numeric(precision=14, scale=2), nullable=False, server_default="0.00"),
        sa.Column("pending_balance", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("sale_agreement_number", sa.String(length=100), nullable=True),
        sa.Column("sale_agreement_date", sa.Date(), nullable=True),
        sa.Column("patta_number", sa.String(length=100), nullable=True),
        sa.Column("chitta_extract_ref", sa.String(length=100), nullable=True),
        sa.Column("fmb_sketch_ref", sa.String(length=100), nullable=True),
        sa.Column("ec_document_ref", sa.String(length=100), nullable=True),
        sa.Column("sale_deed_number", sa.String(length=100), nullable=True),
        sa.Column("sub_registrar_office", sa.String(length=150), nullable=True),
        sa.Column("registration_date", sa.Date(), nullable=True),
        sa.Column("document_attachments", PortableJSON, nullable=True),
        sa.Column("legal_officer_id", sa.Uuid(), nullable=True),
        sa.Column("legal_clearance_notes", sa.Text(), nullable=True),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["buyer_id"], ["buyer_profiles.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["buyer_user_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["channel_partner_id"], ["channel_partners.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["legal_officer_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plot_id"], ["land_records.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["sales_exec_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_plot_bookings_id"), "plot_bookings", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_plot_bookings_booking_number"), "plot_bookings", ["booking_number"], unique=True)
    _create_index_if_missing(op.f("ix_plot_bookings_plot_id"), "plot_bookings", ["plot_id"], unique=False)
    _create_index_if_missing(op.f("ix_plot_bookings_buyer_id"), "plot_bookings", ["buyer_id"], unique=False)
    _create_index_if_missing(op.f("ix_plot_bookings_buyer_user_id"), "plot_bookings", ["buyer_user_id"], unique=False)
    _create_index_if_missing(op.f("ix_plot_bookings_channel_partner_id"), "plot_bookings", ["channel_partner_id"], unique=False)
    _create_index_if_missing(op.f("ix_plot_bookings_sales_exec_id"), "plot_bookings", ["sales_exec_id"], unique=False)
    _create_index_if_missing(op.f("ix_plot_bookings_booking_status"), "plot_bookings", ["booking_status"], unique=False)
    _create_index_if_missing(
        "uq_active_booking_per_plot",
        "plot_bookings",
        ["plot_id"],
        unique=True,
        postgresql_where=sa.text("booking_status != 'CANCELLED'"),
        sqlite_where=sa.text("booking_status != 'CANCELLED'"),
    )

    # 7. Create Stage-Wise Booking Milestones
    _create_table_if_missing(
        "booking_milestones",
        sa.Column("booking_id", sa.Uuid(), nullable=True),
        sa.Column("stage_order", sa.Integer(), nullable=False),
        sa.Column("stage_code", sa.String(length=50), nullable=False),
        sa.Column("milestone_name", sa.String(length=120), nullable=False),
        sa.Column("tranche_percent", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("cumulative_percent", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("due_amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("paid_amount", sa.Numeric(precision=14, scale=2), nullable=False, server_default="0.00"),
        sa.Column("pending_amount", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="PENDING"),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["booking_id"], ["plot_bookings.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("booking_id", "stage_order", name="uq_booking_milestone_order"),
    )
    _create_index_if_missing(op.f("ix_booking_milestones_id"), "booking_milestones", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_booking_milestones_booking_id"), "booking_milestones", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_booking_milestones_stage_code"), "booking_milestones", ["stage_code"], unique=False)
    _create_index_if_missing(op.f("ix_booking_milestones_status"), "booking_milestones", ["status"], unique=False)

    # 8. Add booking ledger fields as nullable so unmapped historical rows remain intact.
    _add_column_if_missing("payments", sa.Column("booking_id", sa.Uuid(), nullable=True))
    _add_column_if_missing("payments", sa.Column("milestone_id", sa.Uuid(), nullable=True))
    _add_column_if_missing("payments", sa.Column("receipt_number", sa.String(length=60), nullable=True))
    _add_column_if_missing("payments", sa.Column("payment_stage", sa.String(length=50), nullable=True))
    _add_column_if_missing("payments", sa.Column("bank_name", sa.String(length=100), nullable=True))
    _add_column_if_missing("payments", sa.Column("branch_name", sa.String(length=100), nullable=True))
    _add_column_if_missing("payments", sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True))
    _add_column_if_missing("payments", sa.Column("verified_by", sa.Uuid(), nullable=True))
    _create_foreign_key("fk_payments_booking", "payments", "plot_bookings", ["booking_id"], ["id"], ondelete="RESTRICT")
    _create_foreign_key("fk_payments_milestone", "payments", "booking_milestones", ["milestone_id"], ["id"], ondelete="SET NULL")
    _create_foreign_key("fk_payments_verifier", "payments", "users", ["verified_by"], ["id"], ondelete="SET NULL")
    _create_index_if_missing(op.f("ix_payments_booking_id"), "payments", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_payments_milestone_id"), "payments", ["milestone_id"], unique=False)
    _create_index_if_missing(op.f("ix_payments_receipt_number"), "payments", ["receipt_number"], unique=True)
    _create_index_if_missing(op.f("ix_payments_payment_stage"), "payments", ["payment_stage"], unique=False)

    _add_column_if_missing("financial_transactions", sa.Column("booking_id", sa.Uuid(), nullable=True))
    _add_column_if_missing("financial_transactions", sa.Column("milestone_id", sa.Uuid(), nullable=True))
    _add_column_if_missing("financial_transactions", sa.Column("booking_paid_after", sa.Numeric(precision=14, scale=2), nullable=True))
    _add_column_if_missing("financial_transactions", sa.Column("booking_balance_after", sa.Numeric(precision=14, scale=2), nullable=True))
    _add_column_if_missing("financial_transactions", sa.Column("receipt_number", sa.String(length=60), nullable=True))
    _create_foreign_key(
        "fk_fin_tx_booking",
        "financial_transactions",
        "plot_bookings",
        ["booking_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    _create_foreign_key(
        "fk_fin_tx_milestone",
        "financial_transactions",
        "booking_milestones",
        ["milestone_id"],
        ["id"],
        ondelete="SET NULL",
    )
    _create_index_if_missing(op.f("ix_financial_transactions_booking_id"), "financial_transactions", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_financial_transactions_milestone_id"), "financial_transactions", ["milestone_id"], unique=False)
    _create_index_if_missing(op.f("ix_financial_transactions_receipt_number"), "financial_transactions", ["receipt_number"], unique=False)

    # 9. Single-Level Brokerage Ledger (replaces MLM commission_ledger)
    _create_table_if_missing(
        "brokerage_ledger",
        sa.Column("channel_partner_id", sa.Uuid(), nullable=False),
        sa.Column("booking_id", sa.Uuid(), nullable=True),
        sa.Column("verified_payment_id", sa.Uuid(), nullable=True),
        sa.Column("sale_value", sa.Numeric(precision=14, scale=2), nullable=False),
        sa.Column("brokerage_rate_percent", sa.Numeric(precision=4, scale=2), nullable=False),
        sa.Column("gross_brokerage", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("tds_rate_percent", sa.Numeric(precision=4, scale=2), nullable=False, server_default="5.00"),
        sa.Column("tds_amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("net_payable", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="CALCULATED"),
        sa.Column("approved_by", sa.Uuid(), nullable=True),
        sa.Column("payout_reference", sa.String(length=100), nullable=True),
        sa.Column("payout_date", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("brokerage_rate_percent >= 2.00 AND brokerage_rate_percent <= 5.00", name="ck_brokerage_rate_bounds"),
        sa.ForeignKeyConstraint(["approved_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["booking_id"], ["plot_bookings.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["channel_partner_id"], ["channel_partners.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["verified_payment_id"], ["payments.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("booking_id", name="uq_single_brokerage_per_booking"),
    )
    _create_index_if_missing(op.f("ix_brokerage_ledger_id"), "brokerage_ledger", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_brokerage_ledger_channel_partner_id"), "brokerage_ledger", ["channel_partner_id"], unique=False)
    _create_index_if_missing(op.f("ix_brokerage_ledger_booking_id"), "brokerage_ledger", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_brokerage_ledger_verified_payment_id"), "brokerage_ledger", ["verified_payment_id"], unique=False)
    _create_index_if_missing(op.f("ix_brokerage_ledger_status"), "brokerage_ledger", ["status"], unique=False)

    # 10. Create Soil, Managed Estate Add-ons, Site Visits, Documents & Employees tables
    _create_table_if_missing(
        "soil_types_master",
        sa.Column("code", sa.String(length=50), nullable=False),
        sa.Column("name_en", sa.String(length=100), nullable=False),
        sa.Column("name_ta", sa.String(length=100), nullable=False),
        sa.Column("name_hi", sa.String(length=100), nullable=True),
        sa.Column("characteristics", sa.Text(), nullable=False),
        sa.Column("water_retention", sa.String(length=100), nullable=False),
        sa.Column("drainage", sa.String(length=100), nullable=False),
        sa.Column("construction_suitability", sa.String(length=150), nullable=False),
        sa.Column("advantages", sa.Text(), nullable=False),
        sa.Column("limitations", sa.Text(), nullable=False),
        sa.Column("recommended_testing", sa.Text(), nullable=False),
        sa.Column("bearing_capacity_range", sa.String(length=100), nullable=False),
        sa.Column("image_url", sa.String(length=500), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_soil_types_master_id"), "soil_types_master", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_soil_types_master_code"), "soil_types_master", ["code"], unique=True)

    _create_table_if_missing(
        "soil_test_requests",
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("plot_id", sa.Uuid(), nullable=True),
        sa.Column("booking_id", sa.Uuid(), nullable=True),
        sa.Column("customer_name", sa.String(length=150), nullable=False),
        sa.Column("customer_phone", sa.String(length=20), nullable=False),
        sa.Column("customer_email", sa.String(length=255), nullable=True),
        sa.Column("site_location", sa.String(length=255), nullable=False),
        sa.Column("survey_number", sa.String(length=100), nullable=True),
        sa.Column("district", sa.String(length=100), nullable=False, server_default="Erode"),
        sa.Column("preferred_test_date", sa.Date(), nullable=True),
        sa.Column("suspected_soil_type", sa.String(length=100), nullable=True),
        sa.Column("test_category", sa.String(length=40), nullable=False, server_default="GEOTECHNICAL"),
        sa.Column("purpose", sa.String(length=100), nullable=False, server_default="Residential House Construction"),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="PENDING"),
        sa.Column("assigned_engineer_id", sa.Uuid(), nullable=True),
        sa.Column("report_pdf_url", sa.String(length=500), nullable=True),
        sa.Column("bearing_capacity_measured", sa.String(length=100), nullable=True),
        sa.Column("ph_level", sa.Numeric(precision=4, scale=2), nullable=True),
        sa.Column("organic_carbon_percent", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("nitrogen_kg_ha", sa.Numeric(precision=7, scale=2), nullable=True),
        sa.Column("phosphorus_kg_ha", sa.Numeric(precision=7, scale=2), nullable=True),
        sa.Column("potassium_kg_ha", sa.Numeric(precision=7, scale=2), nullable=True),
        sa.Column("electrical_conductivity", sa.Numeric(precision=6, scale=2), nullable=True),
        sa.Column("soil_health_grade", sa.String(length=30), nullable=True),
        sa.Column("recommended_crops", sa.Text(), nullable=True),
        sa.Column("engineer_recommendations", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["assigned_engineer_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["booking_id"], ["plot_bookings.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plot_id"], ["land_records.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_soil_test_requests_id"), "soil_test_requests", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_soil_test_requests_user_id"), "soil_test_requests", ["user_id"], unique=False)
    _create_index_if_missing(op.f("ix_soil_test_requests_plot_id"), "soil_test_requests", ["plot_id"], unique=False)
    _create_index_if_missing(op.f("ix_soil_test_requests_booking_id"), "soil_test_requests", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_soil_test_requests_customer_phone"), "soil_test_requests", ["customer_phone"], unique=False)
    _create_index_if_missing(op.f("ix_soil_test_requests_status"), "soil_test_requests", ["status"], unique=False)

    _create_table_if_missing(
        "estate_addon_projects",
        sa.Column("addon_code", sa.String(length=50), nullable=False),
        sa.Column("booking_id", sa.Uuid(), nullable=True),
        sa.Column("plot_id", sa.Uuid(), nullable=True),
        sa.Column("buyer_user_id", sa.Uuid(), nullable=True),
        sa.Column("latest_soil_report_id", sa.Uuid(), nullable=True),
        sa.Column("assigned_supervisor_id", sa.Uuid(), nullable=True),
        sa.Column("addon_type", sa.String(length=50), nullable=False),
        sa.Column("package_title", sa.String(length=150), nullable=False),
        sa.Column("scope_details", PortableJSON, nullable=True),
        sa.Column("estimated_cost", sa.Numeric(precision=12, scale=2), nullable=False, server_default="0.00"),
        sa.Column("milestone_status", sa.String(length=40), nullable=False, server_default="PLANNED"),
        sa.Column("completion_percent", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("target_completion_date", sa.Date(), nullable=True),
        sa.Column("maintenance_notes", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["assigned_supervisor_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["booking_id"], ["plot_bookings.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["buyer_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["latest_soil_report_id"], ["soil_test_requests.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plot_id"], ["land_records.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_estate_addon_projects_id"), "estate_addon_projects", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_estate_addon_projects_addon_code"), "estate_addon_projects", ["addon_code"], unique=True)
    _create_index_if_missing(op.f("ix_estate_addon_projects_booking_id"), "estate_addon_projects", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_estate_addon_projects_plot_id"), "estate_addon_projects", ["plot_id"], unique=False)
    _create_index_if_missing(op.f("ix_estate_addon_projects_buyer_user_id"), "estate_addon_projects", ["buyer_user_id"], unique=False)
    _create_index_if_missing(op.f("ix_estate_addon_projects_latest_soil_report_id"), "estate_addon_projects", ["latest_soil_report_id"], unique=False)
    _create_index_if_missing(op.f("ix_estate_addon_projects_addon_type"), "estate_addon_projects", ["addon_type"], unique=False)
    _create_index_if_missing(op.f("ix_estate_addon_projects_milestone_status"), "estate_addon_projects", ["milestone_status"], unique=False)

    _create_table_if_missing(
        "site_visits",
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("enquiry_id", sa.Uuid(), nullable=True),
        sa.Column("plot_id", sa.Uuid(), nullable=True),
        sa.Column("customer_name", sa.String(length=150), nullable=False),
        sa.Column("customer_phone", sa.String(length=20), nullable=False),
        sa.Column("customer_email", sa.String(length=255), nullable=True),
        sa.Column("project_name", sa.String(length=150), nullable=False),
        sa.Column("scheduled_datetime", sa.DateTime(timezone=True), nullable=False),
        sa.Column("pickup_required", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("pickup_location", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=50), nullable=False, server_default="SCHEDULED"),
        sa.Column("assigned_staff_id", sa.Uuid(), nullable=True),
        sa.Column("feedback", sa.Text(), nullable=True),
        sa.Column("staff_notes", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["assigned_staff_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["enquiry_id"], ["enquiries.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["plot_id"], ["land_records.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_site_visits_id"), "site_visits", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_site_visits_user_id"), "site_visits", ["user_id"], unique=False)
    _create_index_if_missing(op.f("ix_site_visits_enquiry_id"), "site_visits", ["enquiry_id"], unique=False)
    _create_index_if_missing(op.f("ix_site_visits_plot_id"), "site_visits", ["plot_id"], unique=False)
    _create_index_if_missing(op.f("ix_site_visits_customer_phone"), "site_visits", ["customer_phone"], unique=False)
    _create_index_if_missing(op.f("ix_site_visits_status"), "site_visits", ["status"], unique=False)
    _create_index_if_missing(op.f("ix_site_visits_assigned_staff_id"), "site_visits", ["assigned_staff_id"], unique=False)

    _create_table_if_missing(
        "document_records",
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("document_type", sa.String(length=50), nullable=False),
        sa.Column("layout_project_id", sa.Uuid(), nullable=True),
        sa.Column("buyer_id", sa.Uuid(), nullable=True),
        sa.Column("booking_id", sa.Uuid(), nullable=True),
        sa.Column("uploaded_by", sa.Uuid(), nullable=True),
        sa.Column("project_name", sa.String(length=150), nullable=True),
        sa.Column("approval_number", sa.String(length=100), nullable=False),
        sa.Column("issuing_authority", sa.String(length=150), nullable=False),
        sa.Column("document_date", sa.Date(), nullable=True),
        sa.Column("file_url", sa.String(length=500), nullable=False),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("verification_status", sa.String(length=30), nullable=False, server_default="PENDING"),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("verified_by", sa.Uuid(), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["booking_id"], ["plot_bookings.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["buyer_id"], ["buyer_profiles.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["layout_project_id"], ["layout_projects.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["uploaded_by"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["verified_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_document_records_id"), "document_records", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_document_type"), "document_records", ["document_type"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_layout_project_id"), "document_records", ["layout_project_id"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_buyer_id"), "document_records", ["buyer_id"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_booking_id"), "document_records", ["booking_id"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_approval_number"), "document_records", ["approval_number"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_is_public"), "document_records", ["is_public"], unique=False)
    _create_index_if_missing(op.f("ix_document_records_verification_status"), "document_records", ["verification_status"], unique=False)

    _create_table_if_missing(
        "employees",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("employee_id_code", sa.String(length=50), nullable=False),
        sa.Column("department", sa.String(length=100), nullable=False),
        sa.Column("designation", sa.String(length=100), nullable=False),
        sa.Column("joining_date", sa.Date(), nullable=False),
        sa.Column("assigned_territory", sa.String(length=150), nullable=False, server_default="Perundurai & Erode Region"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("emergency_contact", sa.String(length=20), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    _create_index_if_missing(op.f("ix_employees_id"), "employees", ["id"], unique=False)
    _create_index_if_missing(op.f("ix_employees_user_id"), "employees", ["user_id"], unique=True)
    _create_index_if_missing(op.f("ix_employees_employee_id_code"), "employees", ["employee_id_code"], unique=True)

    _create_index_if_missing(op.f("ix_audit_logs_entity_id"), "audit_logs", ["entity_id"], unique=False)


def downgrade() -> None:
    raise RuntimeError(
        "Downgrade 7b3c9e1a4f20 is intentionally unsupported because reversing this "
        "revision would remove ERP structures and could destroy business records. "
        "Use a verified database backup or a separately reviewed forward migration."
    )
