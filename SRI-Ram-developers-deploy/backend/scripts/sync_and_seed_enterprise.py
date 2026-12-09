"""Enterprise Database Synchronization & RERA-Compliant Reference Seeding Script.

Seeds:
  1. System RBAC Roles & Permissions (6 roles)
  2. Layout Projects with DTCP approval, TNRERA registration, village & survey numbers
  3. Individual Plots Inventory under each layout
  4. 8 Geotechnical & Agricultural Soil Types Master
  5. Verified Statutory Public Approval Documents
  6. Verified RERA Channel Partners, Sample Buyer Profiles across all 5 Profile Statuses,
     Direct Plot Bookings + Milestones + Receipts, and Multi-Node Visual Sponsor Tree
"""
import os
import sys
from datetime import datetime, timedelta, timezone
from decimal import Decimal

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

if "--sqlite" in sys.argv:
    idx = sys.argv.index("--sqlite")
    custom_path = None
    if idx + 1 < len(sys.argv) and not sys.argv[idx + 1].startswith("--"):
        custom_path = sys.argv[idx + 1]
    sqlite_path = os.path.abspath(custom_path or os.path.join(BASE_DIR, "backend", "sriramcity_dev.db"))
    os.environ["DATABASE_URL"] = f"sqlite:///{sqlite_path.replace(os.sep, '/')}"

from backend.app.core.database import Base, SessionLocal, engine
from backend.app.core.security import get_password_hash
from backend.app.models import (
    BookingMilestone,
    BrokerageRecord,
    BuyerProfile,
    ChannelPartner,
    DocumentRecord,
    FinancialTransaction,
    LandRecord,
    LayoutProject,
    Payment,
    PlotBooking,
    Role,
    SoilTypeMaster,
    User,
)
from backend.scripts.seed_initial_roles import seed_roles_and_permissions


def sync_schema():
    print("[1/4] Synchronizing relational database tables...")
    Base.metadata.create_all(bind=engine)
    print("-> Schema tables synchronized.")


def seed_soil_master(db):
    print("[2/4] Seeding 8 Geotechnical & Agricultural Soil Types...")
    soil_data = [
        {
            "code": "SOIL_SANDY",
            "name_en": "Sandy Soil",
            "name_ta": "மணல் மண் (Sandy Soil)",
            "name_hi": "रेतीली मिट्टी (Sandy Soil)",
            "characteristics": "Granular texture with high proportion of sand particles (>85%). Low cohesion, loose and non-plastic.",
            "water_retention": "Very Low (Rapid percolation)",
            "drainage": "Excellent",
            "construction_suitability": "Good for light foundations with adequate confinement; requires compaction.",
            "advantages": "High permeability, zero shrinkage/swelling, easy excavation.",
            "limitations": "Low loose bearing capacity, prone to washouts.",
            "recommended_testing": "Standard Penetration Test (SPT), Sieve Analysis, Plate Load Test.",
            "bearing_capacity_range": "100 - 250 kN/m² (Compacted)",
        },
        {
            "code": "SOIL_CLAY",
            "name_en": "Clay Soil",
            "name_ta": "களிமண் (Clay Soil)",
            "name_hi": "चिकनी मिट्टी (Clay Soil)",
            "characteristics": "Fine cohesive mineral particles (<0.002 mm). Retains high moisture.",
            "water_retention": "Very High",
            "drainage": "Poor",
            "construction_suitability": "Requires pile or raft foundation; risk of settlement.",
            "advantages": "Natural water retention for bunds and ponds.",
            "limitations": "Volume shrinkage/expansion across seasons.",
            "recommended_testing": "Atterberg Limits, Free Swell Index, Consolidation Test.",
            "bearing_capacity_range": "75 - 150 kN/m²",
        },
        {
            "code": "SOIL_SILT",
            "name_en": "Silt Soil",
            "name_ta": "வண்டல் மண் / சில்ட் மண் (Silt Soil)",
            "name_hi": "गाद मिट्टी / सिल्ट मिट्टी (Silt Soil)",
            "characteristics": "Fine flour-like texture between sand and clay (0.002 - 0.075 mm).",
            "water_retention": "Moderate to High",
            "drainage": "Poor to Moderate",
            "construction_suitability": "Moderate; assess dynamic stability and water table.",
            "advantages": "Smooth workability, fertile topsoil for agro buffer zones.",
            "limitations": "Susceptible to erosion under heavy runoff.",
            "recommended_testing": "Direct Shear Test, Proctor Test, Hydrometer Analysis.",
            "bearing_capacity_range": "100 - 180 kN/m²",
        },
        {
            "code": "SOIL_LOAMY",
            "name_en": "Loamy Soil",
            "name_ta": "செழிப்பான கலவை மண் (Loamy Soil)",
            "name_hi": "दोमट मिट्टी (Loamy Soil)",
            "characteristics": "Balanced mixture of sand (40%), silt (40%), and clay (20%) with organic matter.",
            "water_retention": "Optimal & Balanced",
            "drainage": "Well-Drained",
            "construction_suitability": "Good after stripping upper humic topsoil; ideal for farmland orchards & estates.",
            "advantages": "Prime fertility for fruit orchards, balanced moisture & aeration.",
            "limitations": "Strip upper organic layer prior to structural RCC footings.",
            "recommended_testing": "NPK Agro Soil Health Test, Core Cutter Bulk Density, CBR.",
            "bearing_capacity_range": "150 - 220 kN/m²",
        },
        {
            "code": "SOIL_BLACK_COTTON",
            "name_en": "Black Cotton Soil",
            "name_ta": "கரிசல் மண் (Black Cotton Soil)",
            "name_hi": "काली कपास मिट्टी (Black Cotton Soil)",
            "characteristics": "Expansive montmorillonite clay exhibiting significant wet/dry volume shifts.",
            "water_retention": "Extreme",
            "drainage": "Poor",
            "construction_suitability": "Requires under-reamed piles and CNS cushion; never place shallow unreinforced footings.",
            "advantages": "Fertile for dryland crops when amended.",
            "limitations": "High shrink-swell pressure requires engineered foundation design.",
            "recommended_testing": "Differential Free Swell (DFS), Triaxial Compression.",
            "bearing_capacity_range": "50 - 100 kN/m² (Unstabilized)",
        },
        {
            "code": "SOIL_RED",
            "name_en": "Red Soil",
            "name_ta": "செம்மண் (Red Soil)",
            "name_hi": "लाल मिट्टी (Red Soil)",
            "characteristics": "Porous granite-weathered soil predominant across Perundurai & Erode belt.",
            "water_retention": "Moderate",
            "drainage": "Good Drainage",
            "construction_suitability": "Highly Recommended for Residential Villas & Agro Orchards.",
            "advantages": "Stable bearing capacity, minimal shrinkage, thrives with drip irrigation.",
            "limitations": "Benefit from organic mulching in high-summer crop plots.",
            "recommended_testing": "Plate Load Test, pH & NPK Orchard Profile, Proctor Compaction.",
            "bearing_capacity_range": "200 - 350 kN/m²",
        },
        {
            "code": "SOIL_ALLUVIAL",
            "name_en": "Alluvial Soil",
            "name_ta": "வண்டல் படுகை மண் (Alluvial Soil)",
            "name_hi": "जलोढ़ मिट्टी (Alluvial Soil)",
            "characteristics": "River-basin stratified deposits rich in minerals.",
            "water_retention": "Moderate to Good",
            "drainage": "Good to Moderate",
            "construction_suitability": "Good with multi-depth borehole log verification.",
            "advantages": "High agricultural productivity & compactable strata.",
            "limitations": "Check depth for soft clay pockets prior to multi-storey construction.",
            "recommended_testing": "Borehole SPT Test, Water Table Log, Soil EC & Micronutrients.",
            "bearing_capacity_range": "180 - 300 kN/m²",
        },
        {
            "code": "SOIL_LATERITE",
            "name_en": "Laterite Soil",
            "name_ta": "செங்கற்கல் மண் (Laterite Soil)",
            "name_hi": "लैटेराइट मिट्टी (Laterite Soil)",
            "characteristics": "Coarse iron-rich gravelly strata that hardens on exposure.",
            "water_retention": "Low to Moderate",
            "drainage": "Excellent",
            "construction_suitability": "Outstanding Foundation Bed with minimal settlement.",
            "advantages": "High shear strength and rock-like bearing profile.",
            "limitations": "Requires pH buffering if planting acid-sensitive fruit crops.",
            "recommended_testing": "Point Load Strength, Soil pH & Organic Carbon Test.",
            "bearing_capacity_range": "300 - 500 kN/m²",
        },
    ]

    for s in soil_data:
        existing = db.query(SoilTypeMaster).filter(SoilTypeMaster.code == s["code"]).first()
        if not existing:
            db.add(SoilTypeMaster(**s))
        else:
            for k, v in s.items():
                setattr(existing, k, v)
    db.commit()
    print("-> 8 Soil classifications seeded.")


def seed_layouts_plots_and_documents(db):
    print("[3/4] Seeding Sanctioned DTCP/TNRERA Layout Projects & Plot Inventory...")
    projects_spec = [
        {
            "project_code": "SRC-RE-PH1",
            "name": "Sri Ram City - Royal Enclave Phase 1",
            "project_type": "RESIDENTIAL_LAYOUT",
            "dtcp_approval_number": "DTCP/TN/ERD/2022/481",
            "tnrera_registration_number": "TN/10/Layout/2023/1029",
            "village": "Chinna Madathupalayam",
            "taluk": "Perundurai",
            "district": "Erode",
            "state": "Tamil Nadu",
            "survey_numbers": "Sy. No. 142/2A, 142/2B",
            "location": "Kumaran Nagar, Perundurai - NH 544 Bypass",
            "total_extent_acres": Decimal("12.50"),
            "description": "DTCP & TNRERA approved residential villa layout with 30ft/40ft tar roads and underground power ducting.",
            "is_active": True,
        },
        {
            "project_code": "SRC-GM-PH2",
            "name": "Sri Ram City - Green Meadows Phase 2",
            "project_type": "RESIDENTIAL_LAYOUT",
            "dtcp_approval_number": "DTCP/TN/ERD/2023/112",
            "tnrera_registration_number": "TN/10/Layout/2023/1402",
            "village": "Perundurai South",
            "taluk": "Perundurai",
            "district": "Erode",
            "state": "Tamil Nadu",
            "survey_numbers": "Sy. No. 145/1C, 145/3A",
            "location": "Near SIPCOT Outer Ring, Perundurai",
            "total_extent_acres": Decimal("18.25"),
            "description": "Gated residential & avenue layout adjacent to SIPCOT corridor and medical college road.",
            "is_active": True,
        },
        {
            "project_code": "SRC-FE-01",
            "name": "Sri Ram City - Agro & Solar Farm Estates",
            "project_type": "MANAGED_FARMLAND",
            "dtcp_approval_number": "DTCP/TN/ERD/2023/209",
            "tnrera_registration_number": "TN/10/Layout/2023/1850",
            "village": "Vijayamangalam",
            "taluk": "Perundurai",
            "district": "Erode",
            "state": "Tamil Nadu",
            "survey_numbers": "Sy. No. 160/4B, 160/4C",
            "location": "Vijayamangalam Highway, Perundurai Taluk",
            "total_extent_acres": Decimal("32.00"),
            "description": "Managed farmland estates with optional eco farmhouse, fruit plantation, automated drip irrigation & solar micro-grid.",
            "is_active": True,
        },
    ]

    projects_by_code = {}
    for p in projects_spec:
        existing = db.query(LayoutProject).filter(LayoutProject.project_code == p["project_code"]).first()
        if not existing:
            existing = LayoutProject(**p)
            db.add(existing)
            db.flush()
        else:
            for k, v in p.items():
                setattr(existing, k, v)
        projects_by_code[p["project_code"]] = existing
    db.commit()

    plots_spec = [
        {
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "plot_number": "Plot #01 (Corner)",
            "survey_number": "Sy. No. 142/2A",
            "area_sqft": Decimal("1500.00"),
            "facing_direction": "EAST",
            "plot_dimensions": "30 x 50 ft",
            "road_width_ft": Decimal("40.00"),
            "price_per_sqft": Decimal("1450.00"),
            "total_price": Decimal("2175000.00"),
            "status": "AVAILABLE",
            "legal_clearance_status": "VERIFIED",
            "boundaries": "North: 40ft Tar Road, South: Plot #02, East: 30ft Road, West: Park",
            "description": "East-facing corner villa plot with 40ft approach road.",
            "is_featured": True,
            "latitude": Decimal("11.274200"),
            "longitude": Decimal("77.582800"),
        },
        {
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "plot_number": "Plot #02",
            "survey_number": "Sy. No. 142/2B",
            "area_sqft": Decimal("1200.00"),
            "facing_direction": "NORTH",
            "plot_dimensions": "30 x 40 ft",
            "road_width_ft": Decimal("30.00"),
            "price_per_sqft": Decimal("1400.00"),
            "total_price": Decimal("1680000.00"),
            "status": "AVAILABLE",
            "legal_clearance_status": "VERIFIED",
            "boundaries": "North: Plot #01, South: Plot #03, East: 30ft Road, West: Boundary",
            "description": "Ready-to-build residential plot on stable red soil.",
            "is_featured": True,
            "latitude": Decimal("11.274500"),
            "longitude": Decimal("77.583000"),
        },
        {
            "layout_project_id": projects_by_code["SRC-GM-PH2"].id,
            "plot_number": "Plot #07",
            "survey_number": "Sy. No. 145/1C",
            "area_sqft": Decimal("2400.00"),
            "facing_direction": "NORTH_EAST",
            "plot_dimensions": "40 x 60 ft",
            "road_width_ft": Decimal("30.00"),
            "price_per_sqft": Decimal("1250.00"),
            "total_price": Decimal("3000000.00"),
            "status": "AVAILABLE",
            "legal_clearance_status": "VERIFIED",
            "boundaries": "North: Plot #06, South: Plot #08, East: Green Buffer, West: 30ft Road",
            "description": "Large duplex villa plot with mature avenue trees.",
            "is_featured": True,
            "latitude": Decimal("11.269000"),
            "longitude": Decimal("77.591000"),
        },
        {
            "layout_project_id": projects_by_code["SRC-FE-01"].id,
            "plot_number": "Farm Estate #03",
            "survey_number": "Sy. No. 160/4B",
            "area_sqft": Decimal("5000.00"),
            "facing_direction": "EAST",
            "plot_dimensions": "50 x 100 ft",
            "road_width_ft": Decimal("40.00"),
            "price_per_sqft": Decimal("850.00"),
            "total_price": Decimal("4250000.00"),
            "status": "AVAILABLE",
            "legal_clearance_status": "VERIFIED",
            "boundaries": "North: Orchard Zone, South: 40ft Road, East: Solar Park, West: Farm #02",
            "description": "Managed farmland estate plot eligible for optional drip irrigation, fruit plantation, solar & eco-farmhouse add-ons.",
            "is_featured": True,
            "latitude": Decimal("11.241000"),
            "longitude": Decimal("77.512000"),
        },
    ]

    for pl in plots_spec:
        existing = (
            db.query(LandRecord)
            .filter(
                LandRecord.layout_project_id == pl["layout_project_id"],
                LandRecord.plot_number == pl["plot_number"],
            )
            .first()
        )
        if not existing:
            db.add(LandRecord(**pl))
    db.commit()

    print("[4/4] Seeding Verified Public Statutory Approval Documents...")
    docs_spec = [
        {
            "title": "Directorate of Town and Country Planning (DTCP) Sanction",
            "document_type": "DTCP",
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "project_name": "Sri Ram City - Royal Enclave Phase 1",
            "approval_number": "DTCP/TN/ERD/2022/481",
            "issuing_authority": "DTCP Erode District Office",
            "file_url": "/documents/dtcp-approval-481-2022.pdf",
            "file_size_bytes": 1845000,
            "is_public": True,
            "verification_status": "VERIFIED",
            "is_verified": True,
            "description": "Sanctioned residential layout with 30ft & 40ft public roads handed over to local body.",
        },
        {
            "title": "TNRERA Project Registration Certificate",
            "document_type": "RERA",
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "project_name": "Sri Ram City - Royal Enclave Phase 1",
            "approval_number": "TN/10/Layout/2023/1029",
            "issuing_authority": "Tamil Nadu Real Estate Regulatory Authority (TNRERA), Chennai",
            "file_url": "/documents/tnrera-registration-1029-2023.pdf",
            "file_size_bytes": 2150000,
            "is_public": True,
            "verification_status": "VERIFIED",
            "is_verified": True,
            "description": "TNRERA registration with escrow compliance and sanctioned plot inventory.",
        },
        {
            "title": "Village Panchayat NOC & Infrastructure Permission",
            "document_type": "LOCAL_BODY",
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "project_name": "Sri Ram City - Royal Enclave Phase 1",
            "approval_number": "CMP/PN/2022/94",
            "issuing_authority": "Chinna Madathupalayam Village Panchayat, Perundurai",
            "file_url": "/documents/panchayat-noc-94-2022.pdf",
            "file_size_bytes": 940000,
            "is_public": True,
            "verification_status": "VERIFIED",
            "is_verified": True,
            "description": "Local body NOC confirming road gifting, drainage, and overhead power infrastructure.",
        },
        {
            "title": "Field Measurement Book (FMB) Survey Sketch",
            "document_type": "LAYOUT_PLAN",
            "layout_project_id": projects_by_code["SRC-FE-01"].id,
            "project_name": "Sri Ram City - Agro & Solar Farm Estates",
            "approval_number": "FMB/ERD/PRD/Sy-160-2023",
            "issuing_authority": "Taluk Surveyor, Perundurai Taluk Office",
            "file_url": "/documents/fmb-survey-160.pdf",
            "file_size_bytes": 3410000,
            "is_public": True,
            "verification_status": "VERIFIED",
            "is_verified": True,
            "description": "Survey sub-division FMB map with verified boundaries and irrigation right-of-way.",
        },
    ]

    for d in docs_spec:
        existing = db.query(DocumentRecord).filter(DocumentRecord.approval_number == d["approval_number"]).first()
        if not existing:
            db.add(DocumentRecord(**d))
    db.commit()
    print("-> Layout projects, plots & verified statutory documents seeded successfully.")


def _get_or_create_user(
    db,
    *,
    email: str,
    full_name: str,
    phone: str,
    role_name: str,
    password: str = "SriRamCity#2026!",
) -> User:
    user = db.query(User).filter(User.email == email).first()
    if not user:
        role = db.query(Role).filter(Role.name == role_name).first()
        user = User(
            email=email,
            phone=phone,
            full_name=full_name,
            hashed_password=get_password_hash(password),
            is_active=True,
            is_verified=True,
            roles=[role] if role else [],
        )
        db.add(user)
        db.flush()
    return user


def seed_sample_customers_and_hierarchy(db):
    """Seed RERA agents, multi-status Customer Profiles, direct plot bookings & visual hierarchy tree."""
    print("[5/5] Seeding RERA Partners, Multi-Status Customer Profiles & Visual Hierarchy Tree...")
    now = datetime.now(timezone.utc)

    # Ensure primary projects exist for sample plot allocations
    projects_by_code = {p.project_code: p for p in db.query(LayoutProject).all()}
    if not projects_by_code:
        seed_layouts_plots_and_documents(db)
        projects_by_code = {p.project_code: p for p in db.query(LayoutProject).all()}

    extra_plots_spec = [
        {
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "plot_number": "Plot #03",
            "survey_number": "Sy. No. 142/2C",
            "area_sqft": Decimal("1200.00"),
            "facing_direction": "EAST",
            "plot_dimensions": "30 x 40 ft",
            "road_width_ft": Decimal("30.00"),
            "price_per_sqft": Decimal("1400.00"),
            "total_price": Decimal("1680000.00"),
            "status": "REGISTERED",
            "legal_clearance_status": "VERIFIED",
            "description": "Completed & registered corner residential plot.",
        },
        {
            "layout_project_id": projects_by_code["SRC-RE-PH1"].id,
            "plot_number": "Plot #04",
            "survey_number": "Sy. No. 142/2D",
            "area_sqft": Decimal("1500.00"),
            "facing_direction": "NORTH",
            "plot_dimensions": "30 x 50 ft",
            "road_width_ft": Decimal("30.00"),
            "price_per_sqft": Decimal("1400.00"),
            "total_price": Decimal("2100000.00"),
            "status": "BOOKED",
            "legal_clearance_status": "VERIFIED",
            "description": "Booked plot in Sale Agreement 30% stage.",
        },
        {
            "layout_project_id": projects_by_code["SRC-GM-PH2"].id,
            "plot_number": "Plot #05",
            "survey_number": "Sy. No. 145/1B",
            "area_sqft": Decimal("1800.00"),
            "facing_direction": "WEST",
            "plot_dimensions": "30 x 60 ft",
            "road_width_ft": Decimal("30.00"),
            "price_per_sqft": Decimal("1250.00"),
            "total_price": Decimal("2250000.00"),
            "status": "BLOCKED",
            "legal_clearance_status": "VERIFIED",
            "description": "Blocked plot with Token Advance hold.",
        },
        {
            "layout_project_id": projects_by_code["SRC-FE-01"].id,
            "plot_number": "Farm Estate #04",
            "survey_number": "Sy. No. 160/4C",
            "area_sqft": Decimal("5000.00"),
            "facing_direction": "NORTH_EAST",
            "plot_dimensions": "50 x 100 ft",
            "road_width_ft": Decimal("40.00"),
            "price_per_sqft": Decimal("850.00"),
            "total_price": Decimal("4250000.00"),
            "status": "BOOKED",
            "legal_clearance_status": "VERIFIED",
            "description": "Managed farmland estate plot with drip irrigation setup.",
        },
    ]

    seeded_plots = {}
    for pl in extra_plots_spec:
        existing = (
            db.query(LandRecord)
            .filter(
                LandRecord.layout_project_id == pl["layout_project_id"],
                LandRecord.plot_number == pl["plot_number"],
            )
            .first()
        )
        if not existing:
            existing = LandRecord(**pl)
            db.add(existing)
            db.flush()
        seeded_plots[pl["plot_number"]] = existing

    # Seed 2 verified RERA Channel Partners
    partner1_user = _get_or_create_user(
        db,
        email="senthil.rera@sriramcity.com",
        full_name="Senthil Kumar (Kongu Realtors)",
        phone="9842211001",
        role_name="RERA_AGENT",
    )
    partner2_user = _get_or_create_user(
        db,
        email="anitha.rera@sriramcity.com",
        full_name="Anitha Rajendran (Erode Estates)",
        phone="9842211002",
        role_name="RERA_AGENT",
    )

    partners_by_code = {}
    for user_obj, p_code, rera_no, agency, pan, rate in [
        (partner1_user, "SRC-RERA-1001", "TN/Agent/2022/0412", "Kongu Property Advisors", "ABCDE4120K", Decimal("3.00")),
        (partner2_user, "SRC-RERA-1002", "TN/Agent/2023/0891", "Erode Heritage Properties", "FGHIJ8910L", Decimal("2.50")),
    ]:
        cp = db.query(ChannelPartner).filter(ChannelPartner.partner_code == p_code).first()
        if not cp:
            cp = ChannelPartner(
                user_id=user_obj.id,
                partner_code=p_code,
                rera_registration_number=rera_no,
                agency_name=agency,
                pan_number=pan,
                bank_name="State Bank of India",
                bank_account_number="30981122001",
                bank_ifsc="SBIN0000898",
                default_brokerage_rate=rate,
                verification_status="VERIFIED",
                verified_at=now - timedelta(days=90),
                is_active=True,
            )
            db.add(cp)
            db.flush()
        partners_by_code[p_code] = cp

    # Seed 8 Customers spanning ALL 5 Profile Statuses + multi-tier visual sponsor hierarchy
    customers_spec = [
        {
            "buyer_code": "SRC-BUY-2026-0001",
            "full_name": "Murugesan S.",
            "father_or_spouse_name": "Subramanian M.",
            "mobile_number": "9842220001",
            "email": "murugesan.buyer@sriramcity.com",
            "address": "42 Kaveri Nagar, Perundurai",
            "aadhaar_number": "412356789011",
            "pan_number": "AAAPM1001K",
            "profile_status": "COMPLETED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1001",
            "sponsor_code": None,
            "placement_side": "LEFT",
            "tree_stage": 4,
            "days_ago": 60,
        },
        {
            "buyer_code": "SRC-BUY-2026-0002",
            "full_name": "Lakshmi Narayanan",
            "father_or_spouse_name": "N. Sundaram",
            "mobile_number": "9842220002",
            "email": "lakshmi.buyer@sriramcity.com",
            "address": "18 Bhavani Main Road, Erode",
            "aadhaar_number": "412356789022",
            "pan_number": "BBBPL2002M",
            "profile_status": "BOOKED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1001",
            "sponsor_code": "SRC-BUY-2026-0001",
            "placement_side": "LEFT",
            "tree_stage": 2,
            "days_ago": 42,
        },
        {
            "buyer_code": "SRC-BUY-2026-0003",
            "full_name": "Kavitha Sundaram",
            "father_or_spouse_name": "Sundararaj K.",
            "mobile_number": "9842220003",
            "email": "kavitha.buyer@sriramcity.com",
            "address": "95 Chennimalai Road, Perundurai",
            "aadhaar_number": "412356789033",
            "pan_number": "CCCPK3003N",
            "profile_status": "ACTIVE",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1001",
            "sponsor_code": "SRC-BUY-2026-0001",
            "placement_side": "RIGHT",
            "tree_stage": 2,
            "days_ago": 35,
        },
        {
            "buyer_code": "SRC-BUY-2026-0004",
            "full_name": "Aravindh Raj",
            "father_or_spouse_name": "Rajagopal V.",
            "mobile_number": "9842220004",
            "email": "aravindh.buyer@sriramcity.com",
            "address": "112 SIPCOT Housing Colony, Perundurai",
            "aadhaar_number": "412356789044",
            "pan_number": "DDDPA4004P",
            "profile_status": "BOOKED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1001",
            "sponsor_code": "SRC-BUY-2026-0002",
            "placement_side": "LEFT",
            "tree_stage": 3,
            "days_ago": 24,
        },
        {
            "buyer_code": "SRC-BUY-2026-0005",
            "full_name": "Deepa Selvam",
            "father_or_spouse_name": "Selvakumar R.",
            "mobile_number": "9842220005",
            "email": "deepa.buyer@sriramcity.com",
            "address": "71 Sampath Nagar, Erode",
            "aadhaar_number": "412356789055",
            "pan_number": "EEEPD5005Q",
            "profile_status": "KYC_VERIFIED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1001",
            "sponsor_code": "SRC-BUY-2026-0002",
            "placement_side": "RIGHT",
            "tree_stage": 3,
            "days_ago": 18,
        },
        {
            "buyer_code": "SRC-BUY-2026-0006",
            "full_name": "Prakash Babu",
            "father_or_spouse_name": "Balasubramanian S.",
            "mobile_number": "9842220006",
            "email": "prakash.buyer@sriramcity.com",
            "address": "24 Kangayam Cross Road, Tiruppur",
            "aadhaar_number": "412356789066",
            "pan_number": "FFFPP6006R",
            "profile_status": "KYC_VERIFIED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1002",
            "sponsor_code": "SRC-BUY-2026-0003",
            "placement_side": "LEFT",
            "tree_stage": 3,
            "days_ago": 12,
        },
        {
            "buyer_code": "SRC-BUY-2026-0007",
            "full_name": "Meenakshi Velu",
            "father_or_spouse_name": "Velusamy C.",
            "mobile_number": "9842220007",
            "email": "meenakshi.buyer@sriramcity.com",
            "address": "8 Avinashi Highway, Vijayamangalam",
            "aadhaar_number": "412356789077",
            "pan_number": "GGGPM7007S",
            "profile_status": "PENDING",
            "kyc_status": "PENDING",
            "agent_code": "SRC-RERA-1002",
            "sponsor_code": "SRC-BUY-2026-0003",
            "placement_side": "RIGHT",
            "tree_stage": 3,
            "days_ago": 4,
        },
        {
            "buyer_code": "SRC-BUY-2026-0008",
            "full_name": "Karthik Subramanian",
            "father_or_spouse_name": "Subramanian T.",
            "mobile_number": "9842220008",
            "email": "karthik.buyer@sriramcity.com",
            "address": "56 Gobichettipalayam Main Rd, Erode",
            "aadhaar_number": "412356789088",
            "pan_number": "HHHPK8008T",
            "profile_status": "BOOKED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1002",
            "sponsor_code": None,
            "placement_side": "LEFT",
            "tree_stage": 2,
            "days_ago": 15,
        },
    ]

    buyers_by_code = {}
    for spec in customers_spec:
        u = _get_or_create_user(
            db,
            email=spec["email"],
            full_name=spec["full_name"],
            phone=spec["mobile_number"],
            role_name="CUSTOMER",
        )
        bp = db.query(BuyerProfile).filter(BuyerProfile.buyer_code == spec["buyer_code"]).first()
        sponsor_bp = buyers_by_code.get(spec["sponsor_code"]) if spec["sponsor_code"] else None
        agent_cp = partners_by_code.get(spec["agent_code"]) if spec["agent_code"] else None
        if not bp:
            bp = BuyerProfile(
                user_id=u.id,
                buyer_code=spec["buyer_code"],
                full_name=spec["full_name"],
                father_or_spouse_name=spec["father_or_spouse_name"],
                mobile_number=spec["mobile_number"],
                email=spec["email"],
                address=spec["address"],
                city="Perundurai",
                taluk="Perundurai",
                district="Erode",
                state="Tamil Nadu",
                pincode="638052",
                aadhaar_number=spec["aadhaar_number"],
                pan_number=spec["pan_number"],
                bank_name="Canara Bank",
                bank_account_number="110022334455",
                bank_ifsc="CNRB0001234",
                bank_branch="Perundurai",
                nominee_name=spec["father_or_spouse_name"],
                nominee_relationship="Family",
                kyc_status=spec["kyc_status"],
                profile_status=spec["profile_status"],
                verified_at=(now - timedelta(days=spec["days_ago"])) if spec["kyc_status"] == "VERIFIED" else None,
                assigned_agent_id=agent_cp.id if agent_cp else None,
                sponsor_buyer_id=sponsor_bp.id if sponsor_bp else None,
                sponsor_user_id=(sponsor_bp.user_id if sponsor_bp else (agent_cp.user_id if agent_cp else None)),
                sponsor_code=spec["sponsor_code"] or spec["agent_code"],
                placement_side=spec["placement_side"],
                tree_stage=spec["tree_stage"],
            )
            db.add(bp)
            db.flush()
        buyers_by_code[spec["buyer_code"]] = bp

    # Seed sample Plot Bookings, 4 Milestones, Payments & single-level RERA Brokerage for Murugesan
    sample_bookings = [
        (
            "SRC-BK-2026-0001",
            "Plot #03",
            "SRC-BUY-2026-0001",
            "SRC-RERA-1001",
            "REGISTERED",
            Decimal("1680000.00"),
            Decimal("1680000.00"),
            "RCPT-2026-0001",
        ),
        (
            "SRC-BK-2026-0002",
            "Plot #04",
            "SRC-BUY-2026-0002",
            "SRC-RERA-1001",
            "AGREEMENT_SIGNED",
            Decimal("2100000.00"),
            Decimal("630000.00"),
            "RCPT-2026-0002",
        ),
        (
            "SRC-BK-2026-0003",
            "Plot #05",
            "SRC-BUY-2026-0004",
            "SRC-RERA-1001",
            "BLOCKED",
            Decimal("2250000.00"),
            Decimal("150000.00"),
            "RCPT-2026-0003",
        ),
        (
            "SRC-BK-2026-0004",
            "Farm Estate #04",
            "SRC-BUY-2026-0008",
            "SRC-RERA-1002",
            "BOOKED",
            Decimal("4250000.00"),
            Decimal("425000.00"),
            "RCPT-2026-0004",
        ),
    ]

    for bk_num, plot_num, b_code, cp_code, bk_status, agreed, paid, rcpt_num in sample_bookings:
        existing_bk = db.query(PlotBooking).filter(PlotBooking.booking_number == bk_num).first()
        plot_obj = seeded_plots[plot_num]
        buyer_obj = buyers_by_code[b_code]
        partner_obj = partners_by_code[cp_code]

        if not existing_bk:
            active_on_plot = (
                db.query(PlotBooking)
                .filter(PlotBooking.plot_id == plot_obj.id, PlotBooking.booking_status != "CANCELLED")
                .first()
            )
            if active_on_plot:
                existing_bk = active_on_plot
            else:
                existing_bk = PlotBooking(
                    booking_number=bk_num,
                    plot_id=plot_obj.id,
                    buyer_id=buyer_obj.id,
                    buyer_user_id=buyer_obj.user_id,
                    channel_partner_id=partner_obj.id,
                    booking_status=bk_status,
                    booking_date=now - timedelta(days=30),
                    agreed_total_price=agreed,
                    total_paid_amount=paid,
                    pending_balance=max(Decimal("0.00"), agreed - paid),
                )
                db.add(existing_bk)
                db.flush()

                milestones_spec = [
                    (1, "TOKEN_ADVANCE", "Token Advance", Decimal("10.00"), Decimal("10.00")),
                    (2, "SALE_AGREEMENT_30", "Sale Agreement - 30%", Decimal("20.00"), Decimal("30.00")),
                    (3, "DEVELOPMENT_REGISTRATION_70", "Development/Registration - 70%", Decimal("40.00"), Decimal("70.00")),
                    (4, "COMPLETED", "Completed", Decimal("30.00"), Decimal("100.00")),
                ]
                remaining_paid = paid
                for order, code, title, tranche_pct, cum_pct in milestones_spec:
                    due_amt = (agreed * tranche_pct / Decimal("100.00")).quantize(Decimal("0.01"))
                    paid_for_m = min(due_amt, remaining_paid)
                    remaining_paid = max(Decimal("0.00"), remaining_paid - paid_for_m)
                    m_status = (
                        "COMPLETED"
                        if (bk_status == "REGISTERED" or paid_for_m >= due_amt)
                        else ("PARTIALLY_PAID" if paid_for_m > 0 else "PENDING")
                    )
                    m = BookingMilestone(
                        booking_id=existing_bk.id,
                        stage_order=order,
                        stage_code=code,
                        milestone_name=title,
                        tranche_percent=tranche_pct,
                        cumulative_percent=cum_pct,
                        due_amount=due_amt,
                        paid_amount=paid_for_m,
                        pending_amount=max(Decimal("0.00"), due_amt - paid_for_m),
                        status=m_status,
                        completed_at=now if m_status == "COMPLETED" else None,
                    )
                    db.add(m)

        if not db.query(Payment).filter(Payment.receipt_number == rcpt_num).first():
            pay = Payment(
                user_id=buyer_obj.user_id,
                booking_id=existing_bk.id,
                payment_stage="COMPLETED" if bk_status == "REGISTERED" else "TOKEN_ADVANCE",
                amount=paid,
                payment_method="NEFT",
                transaction_reference=f"NEFT-{rcpt_num}",
                receipt_number=rcpt_num,
                bank_name="State Bank of India",
                status="VERIFIED",
                verified_at=now - timedelta(days=20),
            )
            db.add(pay)
            db.flush()
            db.add(
                FinancialTransaction(
                    user_id=buyer_obj.user_id,
                    booking_id=existing_bk.id,
                    payment_id=pay.id,
                    transaction_type="MILESTONE_RECEIPT",
                    amount=paid,
                    booking_paid_after=paid,
                    booking_balance_after=max(Decimal("0.00"), agreed - paid),
                    receipt_number=rcpt_num,
                    reference_number=f"TXN-{rcpt_num}",
                    description=f"Verified payment receipt {rcpt_num} for {bk_num}",
                    status="COMPLETED",
                )
            )

        # Single-level RERA brokerage strictly on Murugesan's verified direct plot sale
        if bk_num == "SRC-BK-2026-0001":
            if not db.query(BrokerageRecord).filter(BrokerageRecord.booking_id == existing_bk.id).first():
                gross = (agreed * Decimal("3.00") / Decimal("100.00")).quantize(Decimal("0.01"))
                tds = (gross * Decimal("5.00") / Decimal("100.00")).quantize(Decimal("0.01"))
                db.add(
                    BrokerageRecord(
                        channel_partner_id=partner_obj.id,
                        booking_id=existing_bk.id,
                        sale_value=agreed,
                        brokerage_rate_percent=Decimal("3.00"),
                        gross_brokerage=gross,
                        tds_rate_percent=Decimal("5.00"),
                        tds_amount=tds,
                        net_payable=gross - tds,
                        status="PAID",
                        payout_reference="UTR-RERA-2026-1001",
                        payout_date=now - timedelta(days=10),
                        notes="Single-level direct RERA channel partner brokerage after verified sale.",
                    )
                )

    _seed_extended_perundurai_dataset(db)
    db.commit()
    print("-> Sample RERA partners, 10 customer profiles, 25 Perundurai plots & full ERP sample dataset seeded cleanly.")


def _seed_extended_perundurai_dataset(db):
    """Idempotently expands Perundurai sample dataset to 25 plots plus CRM, Soil, Estate, Vault & Staff data."""
    from datetime import date, datetime, timedelta, timezone
    from decimal import Decimal
    from backend.app.models import (
        BookingMilestone,
        BrokerageRecord,
        BuyerProfile,
        ChannelPartner,
        DocumentRecord,
        Employee,
        Enquiry,
        EstateAddonProject,
        FinancialTransaction,
        LandRecord,
        LayoutProject,
        Payment,
        PlotBooking,
        Role,
        SiteVisit,
        SoilTestRequest,
        User,
    )

    now = datetime.now(timezone.utc)
    today = date.today()

    # Ensure staff & RERA agent users exist for CRM/Employee/Partner linkages
    available_roles = {r.name for r in db.query(Role).all()}
    partner_role = next((r for r in ["RERA_AGENT", "AGENT", "PARTNER", "STAFF", "CUSTOMER"] if r in available_roles), "CUSTOMER")
    sales_role = next((r for r in ["SALES_EXEC", "STAFF", "ADMIN", "CUSTOMER"] if r in available_roles), "CUSTOMER")
    accounts_role = next((r for r in ["ACCOUNTS", "ADMIN", "STAFF", "CUSTOMER"] if r in available_roles), "CUSTOMER")

    sales_user = _get_or_create_user(
        db,
        email="sales.perundurai@sriramcity.com",
        full_name="Suresh Kumar (Sales Lead)",
        phone="9842100011",
        role_name=sales_role,
    )
    accounts_user = _get_or_create_user(
        db,
        email="accounts.erode@sriramcity.com",
        full_name="Priyadharshini R. (Accounts)",
        phone="9842100012",
        role_name=accounts_role,
    )
    field_user = _get_or_create_user(
        db,
        email="estate.engineer@sriramcity.com",
        full_name="Manikandan V. (Estate Civil Engineer)",
        phone="9842100013",
        role_name=sales_role,
    )

    # Seed Employees idempotently
    for emp_user, emp_code, dept, desig, territory, days_employed in [
        (sales_user, "EMP-SRC-001", "Sales", "Senior Plot Advisor", "Perundurai & SIPCOT Corridor", 420),
        (accounts_user, "EMP-SRC-002", "Accounts", "Senior Accounts Executive", "Erode Head Office", 510),
        (field_user, "EMP-SRC-003", "Engineering", "Site & Agro Estate Engineer", "Kanjikovil & Ingur Layouts", 260),
    ]:
        existing_emp = db.query(Employee).filter(
            (Employee.employee_id_code == emp_code) | (Employee.user_id == emp_user.id)
        ).first()
        if not existing_emp:
            db.add(
                Employee(
                    user_id=emp_user.id,
                    employee_id_code=emp_code,
                    department=dept,
                    designation=desig,
                    joining_date=today - timedelta(days=days_employed),
                    assigned_territory=territory,
                    is_active=True,
                    emergency_contact="9842100099",
                    notes=f"Seeded {dept} team member",
                )
            )
    db.flush()

    # Ensure 3rd RERA Partner exists
    partner3_user = _get_or_create_user(
        db,
        email="selvam.partner@sriramcity.com",
        full_name="Selvam Natarajan (RERA Agent)",
        phone="9842330003",
        role_name=partner_role,
    )
    if not db.query(ChannelPartner).filter(ChannelPartner.partner_code == "SRC-RERA-1003").first():
        db.add(
            ChannelPartner(
                user_id=partner3_user.id,
                partner_code="SRC-RERA-1003",
                rera_registration_number="TN/Agent/2024/1184",
                agency_name="Perundurai Land Consultancy",
                pan_number="JKLMN1184M",
                bank_name="Indian Bank",
                bank_account_number="66778899001",
                bank_ifsc="IDIB000P042",
                default_brokerage_rate=Decimal("3.50"),
                verification_status="VERIFIED",
                verified_at=now - timedelta(days=30),
                is_active=True,
            )
        )
        db.flush()

    partners_by_code = {cp.partner_code: cp for cp in db.query(ChannelPartner).all()}
    buyers_by_code = {bp.buyer_code: bp for bp in db.query(BuyerProfile).all()}

    # Add 2 additional buyers (bringing total to 10 across 4 hierarchy levels)
    extra_buyers = [
        {
            "buyer_code": "SRC-BUY-2026-0009",
            "full_name": "Senthil Nathan",
            "father_or_spouse_name": "Nataraj K.",
            "mobile_number": "9842220009",
            "email": "senthil.buyer@sriramcity.com",
            "address": "14 Perundurai RS Road, Perundurai",
            "aadhaar_number": "412356789099",
            "pan_number": "IIIJS9009U",
            "profile_status": "COMPLETED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1003",
            "sponsor_code": "SRC-BUY-2026-0004",
            "placement_side": "LEFT",
            "tree_stage": 4,
            "days_ago": 9,
        },
        {
            "buyer_code": "SRC-BUY-2026-0010",
            "full_name": "Anitha Krishnan",
            "father_or_spouse_name": "Krishnamoorthy P.",
            "mobile_number": "9842220010",
            "email": "anitha.buyer@sriramcity.com",
            "address": "33 Nasiyanur Main Road, Erode",
            "aadhaar_number": "412356789100",
            "pan_number": "JJJPA0010V",
            "profile_status": "BOOKED",
            "kyc_status": "VERIFIED",
            "agent_code": "SRC-RERA-1002",
            "sponsor_code": "SRC-BUY-2026-0005",
            "placement_side": "RIGHT",
            "tree_stage": 4,
            "days_ago": 5,
        },
    ]
    for spec in extra_buyers:
        u = _get_or_create_user(
            db,
            email=spec["email"],
            full_name=spec["full_name"],
            phone=spec["mobile_number"],
            role_name="CUSTOMER",
        )
        bp = buyers_by_code.get(spec["buyer_code"])
        if not bp:
            sponsor_bp = buyers_by_code.get(spec["sponsor_code"])
            agent_cp = partners_by_code.get(spec["agent_code"])
            bp = BuyerProfile(
                user_id=u.id,
                buyer_code=spec["buyer_code"],
                full_name=spec["full_name"],
                father_or_spouse_name=spec["father_or_spouse_name"],
                mobile_number=spec["mobile_number"],
                email=spec["email"],
                address=spec["address"],
                city="Perundurai",
                taluk="Perundurai",
                district="Erode",
                state="Tamil Nadu",
                pincode="638052",
                aadhaar_number=spec["aadhaar_number"],
                pan_number=spec["pan_number"],
                bank_name="Canara Bank",
                bank_account_number="110022334499",
                bank_ifsc="CNRB0001234",
                bank_branch="Perundurai",
                nominee_name=spec["father_or_spouse_name"],
                nominee_relationship="Family",
                kyc_status=spec["kyc_status"],
                profile_status=spec["profile_status"],
                verified_at=now - timedelta(days=spec["days_ago"]),
                assigned_agent_id=agent_cp.id if agent_cp else None,
                sponsor_buyer_id=sponsor_bp.id if sponsor_bp else None,
                sponsor_user_id=(sponsor_bp.user_id if sponsor_bp else (agent_cp.user_id if agent_cp else None)),
                sponsor_code=spec["sponsor_code"] or spec["agent_code"],
                placement_side=spec["placement_side"],
                tree_stage=spec["tree_stage"],
            )
            db.add(bp)
            db.flush()
            buyers_by_code[spec["buyer_code"]] = bp

    # Add 17 additional Perundurai plots (total 25 plots across all 3 DTCP/TNRERA layouts)
    layouts = {lp.project_code: lp for lp in db.query(LayoutProject).all()}
    extra_perundurai_plots = [
        ("SRC-RE-PH1", "Plot #06", "S.F. No. 142/1B", Decimal("1200.00"), "NORTH", "30 x 40 ft", Decimal("40.00"), Decimal("1250.00"), "REGISTERED", False, 11.2752, 77.5831),
        ("SRC-RE-PH1", "Plot #08", "S.F. No. 142/1C", Decimal("1500.00"), "EAST", "30 x 50 ft", Decimal("33.00"), Decimal("1200.00"), "AVAILABLE", False, 11.2755, 77.5834),
        ("SRC-RE-PH1", "Plot #09", "S.F. No. 142/1C", Decimal("1800.00"), "NORTH_EAST", "36 x 50 ft", Decimal("40.00"), Decimal("1300.00"), "AVAILABLE", True, 11.2758, 77.5837),
        ("SRC-RE-PH1", "Plot #10", "S.F. No. 142/2A", Decimal("1200.00"), "EAST", "30 x 40 ft", Decimal("30.00"), Decimal("1180.00"), "BOOKED", False, 11.2760, 77.5839),
        ("SRC-RE-PH1", "Plot #11", "S.F. No. 142/2A", Decimal("1350.00"), "WEST", "30 x 45 ft", Decimal("30.00"), Decimal("1150.00"), "AVAILABLE", False, 11.2762, 77.5841),
        ("SRC-RE-PH1", "Plot #12", "S.F. No. 142/2B", Decimal("1600.00"), "NORTH", "40 x 40 ft", Decimal("33.00"), Decimal("1225.00"), "BLOCKED", False, 11.2764, 77.5844),
        ("SRC-RE-PH1", "Plot #14", "S.F. No. 142/2C", Decimal("2400.00"), "NORTH_EAST", "40 x 60 ft", Decimal("40.00"), Decimal("1350.00"), "AVAILABLE", True, 11.2767, 77.5847),
        ("SRC-GM-PH2", "Plot #15", "S.F. No. 204/3A", Decimal("1200.00"), "EAST", "30 x 40 ft", Decimal("33.00"), Decimal("980.00"), "AVAILABLE", False, 11.2810, 77.5901),
        ("SRC-GM-PH2", "Plot #16", "S.F. No. 204/3A", Decimal("1500.00"), "NORTH", "30 x 50 ft", Decimal("33.00"), Decimal("1020.00"), "AVAILABLE", False, 11.2812, 77.5904),
        ("SRC-GM-PH2", "Plot #17", "S.F. No. 204/3B", Decimal("1800.00"), "SOUTH", "30 x 60 ft", Decimal("30.00"), Decimal("950.00"), "BLOCKED", False, 11.2815, 77.5906),
        ("SRC-GM-PH2", "Plot #18", "S.F. No. 204/3B", Decimal("2000.00"), "NORTH_EAST", "40 x 50 ft", Decimal("40.00"), Decimal("1080.00"), "BOOKED", True, 11.2818, 77.5909),
        ("SRC-GM-PH2", "Plot #19", "S.F. No. 204/3C", Decimal("1250.00"), "WEST", "25 x 50 ft", Decimal("30.00"), Decimal("960.00"), "AVAILABLE", False, 11.2820, 77.5911),
        ("SRC-GM-PH2", "Plot #20", "S.F. No. 204/3C", Decimal("1650.00"), "EAST", "33 x 50 ft", Decimal("33.00"), Decimal("1010.00"), "REGISTERED", False, 11.2823, 77.5914),
        ("SRC-FE-01", "Farm Estate #01", "S.F. No. 89/2A", Decimal("6534.00"), "NORTH_EAST", "66 x 99 ft (15 Cents)", Decimal("33.00"), Decimal("680.00"), "AVAILABLE", True, 11.2910, 77.5712),
        ("SRC-FE-01", "Farm Estate #02", "S.F. No. 89/2A", Decimal("5445.00"), "EAST", "55 x 99 ft (12.5 Cents)", Decimal("33.00"), Decimal("650.00"), "AVAILABLE", False, 11.2913, 77.5715),
        ("SRC-FE-01", "Farm Estate #05", "S.F. No. 89/2C", Decimal("8712.00"), "NORTH", "88 x 99 ft (20 Cents)", Decimal("40.00"), Decimal("640.00"), "BLOCKED", False, 11.2916, 77.5719),
        ("SRC-FE-01", "Farm Estate #06", "S.F. No. 89/2C", Decimal("6534.00"), "EAST", "66 x 99 ft (15 Cents)", Decimal("33.00"), Decimal("660.00"), "AVAILABLE", False, 11.2919, 77.5722),
    ]

    for proj_code, plot_no, sf_no, sqft, facing, dims, road_ft, rate, p_status, featured, lat, lng in extra_perundurai_plots:
        lp = layouts.get(proj_code)
        if not lp:
            continue
        existing_plot = db.query(LandRecord).filter(
            LandRecord.layout_project_id == lp.id,
            LandRecord.plot_number == plot_no,
        ).first()
        if not existing_plot:
            db.add(
                LandRecord(
                    layout_project_id=lp.id,
                    plot_number=plot_no,
                    survey_number=sf_no,
                    area_sqft=sqft,
                    facing_direction=facing,
                    plot_dimensions=dims,
                    road_width_ft=road_ft,
                    price_per_sqft=rate,
                    total_price=(sqft * rate).quantize(Decimal("0.01")),
                    status=p_status,
                    legal_clearance_status="VERIFIED",
                    water_facility=True,
                    electricity_facility=True,
                    nearby_landmarks=f"{lp.location} - SIPCOT & NH-544 Corridor",
                    boundaries="Clear fenced boundary with EB pole & blacktop road",
                    description=f"DTCP & TNRERA approved plot {plot_no} in {lp.name}",
                    latitude=Decimal(str(lat)),
                    longitude=Decimal(str(lng)),
                    is_featured=featured,
                )
            )
    db.flush()

    plots_by_num = {pl.plot_number: pl for pl in db.query(LandRecord).all()}

    # Extra Bookings, 4-stage Milestones, Today Verified + Pending Receipts & RERA Brokerage
    extra_bookings_spec = [
        {
            "booking_number": "SRC-BK-2026-0005",
            "plot_num": "Plot #06",
            "buyer_code": "SRC-BUY-2026-0009",
            "agent_code": "SRC-RERA-1003",
            "status": "REGISTERED",
            "total": Decimal("1500000.00"),
            "paid_verified": Decimal("1500000.00"),
            "rcpt_no": "SRC-RCPT-2026-0005",
            "txn_ref": "NEFT-SRC-2026-0005",
            "stage_code": "COMPLETED",
            "method": "NEFT",
            "paid_days_ago": 7,
            "pending_rcpt": None,
            "brokerage_status": "PAID",
            "rate": Decimal("3.50"),
        },
        {
            "booking_number": "SRC-BK-2026-0006",
            "plot_num": "Plot #18",
            "buyer_code": "SRC-BUY-2026-0010",
            "agent_code": "SRC-RERA-1002",
            "status": "BOOKED",
            "total": Decimal("2160000.00"),
            "paid_verified": Decimal("216000.00"),
            "rcpt_no": "SRC-RCPT-2026-0006",
            "txn_ref": "IMPS-SRC-2026-0006",
            "stage_code": "TOKEN_ADVANCE",
            "method": "IMPS",
            "paid_days_ago": 3,
            "pending_rcpt": ("SRC-RCPT-2026-0007", "UPI-SRC-2026-0007", Decimal("432000.00"), "SALE_AGREEMENT_30", "UPI"),
            "brokerage_status": "APPROVED",
            "rate": Decimal("2.50"),
        },
        {
            "booking_number": "SRC-BK-2026-0007",
            "plot_num": "Plot #10",
            "buyer_code": "SRC-BUY-2026-0004",
            "agent_code": "SRC-RERA-1003",
            "status": "AGREEMENT_SIGNED",
            "total": Decimal("1416000.00"),
            "paid_verified": Decimal("424800.00"),
            "rcpt_no": "SRC-RCPT-2026-0008",
            "txn_ref": "RTGS-SRC-2026-0008",
            "stage_code": "SALE_AGREEMENT_30",
            "method": "RTGS",
            "paid_days_ago": 0,  # Today's verified collection for Owner Command Center KPI!
            "pending_rcpt": None,
            "brokerage_status": "CALCULATED",
            "rate": Decimal("3.50"),
        },
        {
            "booking_number": "SRC-BK-2026-0008",
            "plot_num": "Plot #20",
            "buyer_code": "SRC-BUY-2026-0001",
            "agent_code": "SRC-RERA-1002",
            "status": "REGISTERED",
            "total": Decimal("1666500.00"),
            "paid_verified": Decimal("1666500.00"),
            "rcpt_no": "SRC-RCPT-2026-0009",
            "txn_ref": "NEFT-SRC-2026-0009",
            "stage_code": "COMPLETED",
            "method": "NEFT",
            "paid_days_ago": 14,
            "pending_rcpt": None,
            "brokerage_status": "PAID",
            "rate": Decimal("2.50"),
        },
    ]

    milestone_defs = [
        (1, "TOKEN_ADVANCE", "Token Advance", Decimal("10.00"), Decimal("10.00")),
        (2, "SALE_AGREEMENT_30", "Sale Agreement - 30%", Decimal("20.00"), Decimal("30.00")),
        (3, "DEVELOPMENT_REGISTRATION_70", "Development/Registration - 70%", Decimal("40.00"), Decimal("70.00")),
        (4, "COMPLETED", "Completed", Decimal("30.00"), Decimal("100.00")),
    ]

    bookings_by_num = {bk.booking_number: bk for bk in db.query(PlotBooking).all()}
    for spec in extra_bookings_spec:
        pl = plots_by_num.get(spec["plot_num"])
        bp = buyers_by_code.get(spec["buyer_code"])
        cp = partners_by_code.get(spec["agent_code"])
        if not pl or not bp:
            continue
        bk = bookings_by_num.get(spec["booking_number"])
        if not bk:
            bk_on_plot = db.query(PlotBooking).filter(
                PlotBooking.plot_id == pl.id,
                PlotBooking.booking_status != "CANCELLED",
            ).first()
            if bk_on_plot:
                bookings_by_num[bk_on_plot.booking_number] = bk_on_plot
                continue
            total_val = spec["total"]
            paid_val = spec["paid_verified"]
            bk = PlotBooking(
                booking_number=spec["booking_number"],
                plot_id=pl.id,
                buyer_id=bp.id,
                buyer_user_id=bp.user_id,
                channel_partner_id=cp.id if cp else None,
                sales_exec_id=sales_user.id,
                booking_status=spec["status"],
                booking_date=now - timedelta(days=max(spec["paid_days_ago"], 1)),
                agreed_total_price=total_val,
                total_paid_amount=paid_val,
                pending_balance=(total_val - paid_val).quantize(Decimal("0.01")),
                sub_registrar_office="Sub-Registrar Office, Perundurai",
                registration_date=(today - timedelta(days=2)) if spec["status"] == "REGISTERED" else None,
                sale_deed_number=f"DOC-PER-{spec['booking_number'][-4:]}" if spec["status"] == "REGISTERED" else None,
                patta_number=f"PATTA-{pl.survey_number}" if spec["status"] == "REGISTERED" else None,
            )
            db.add(bk)
            db.flush()
            bookings_by_num[bk.booking_number] = bk

            # Build 4 milestones with accurate paid vs pending split
            remaining_paid = paid_val
            target_ms = None
            for order, s_code, s_name, tranche_pct, cum_pct in milestone_defs:
                due_amt = (total_val * tranche_pct / Decimal("100.00")).quantize(Decimal("0.01"))
                if order == 4:
                    prior_sum = sum(
                        (total_val * t / Decimal("100.00")).quantize(Decimal("0.01"))
                        for _, _, _, t, _ in milestone_defs[:3]
                    )
                    due_amt = (total_val - prior_sum).quantize(Decimal("0.01"))
                alloc = min(remaining_paid, due_amt)
                remaining_paid = (remaining_paid - alloc).quantize(Decimal("0.01"))
                pend = (due_amt - alloc).quantize(Decimal("0.01"))
                ms_status = "COMPLETED" if pend == Decimal("0.00") else ("PARTIALLY_PAID" if alloc > Decimal("0.00") else "PENDING")
                ms = BookingMilestone(
                    booking_id=bk.id,
                    stage_order=order,
                    stage_code=s_code,
                    milestone_name=s_name,
                    tranche_percent=tranche_pct,
                    cumulative_percent=cum_pct,
                    due_amount=due_amt,
                    paid_amount=alloc,
                    pending_amount=pend,
                    status=ms_status,
                    due_date=today + timedelta(days=order * 20),
                    completed_at=(now - timedelta(days=spec["paid_days_ago"])) if pend == Decimal("0.00") else None,
                )
                db.add(ms)
                db.flush()
                if s_code == spec["stage_code"]:
                    target_ms = ms

            # Verified payment receipt + ledger entry
            pay_dt = now if spec["paid_days_ago"] == 0 else (now - timedelta(days=spec["paid_days_ago"]))
            if not db.query(Payment).filter(Payment.receipt_number == spec["rcpt_no"]).first():
                pmt = Payment(
                    user_id=bp.user_id,
                    booking_id=bk.id,
                    milestone_id=target_ms.id if target_ms else None,
                    receipt_number=spec["rcpt_no"],
                    transaction_reference=spec["txn_ref"],
                    payment_stage=spec["stage_code"],
                    amount=paid_val,
                    payment_method=spec["method"],
                    bank_name="Canara Bank Perundurai",
                    status="VERIFIED",
                    payment_date=pay_dt,
                    verified_at=pay_dt,
                    verified_by=accounts_user.id,
                    notes=f"Seeded verified milestone receipt for {pl.plot_number}",
                )
                db.add(pmt)
                db.flush()
                db.add(
                    FinancialTransaction(
                        payment_id=pmt.id,
                        booking_id=bk.id,
                        milestone_id=target_ms.id if target_ms else None,
                        user_id=bp.user_id,
                        transaction_type="MILESTONE_RECEIPT",
                        amount=paid_val,
                        booking_paid_after=paid_val,
                        booking_balance_after=(total_val - paid_val).quantize(Decimal("0.01")),
                        status="COMPLETED",
                        receipt_number=spec["rcpt_no"],
                        reference_number=f"LED-{spec['rcpt_no']}",
                        description=f"Verified payment for {pl.plot_number} ({spec['booking_number']})",
                    )
                )

            # Optional unverified pending UPI payment for staff verification queue & alerts
            if spec["pending_rcpt"]:
                # Phase 21: a PENDING payment has NO receipt number (it is issued only on verification).
                # The first tuple value is kept only as a stable label for this seed row.
                _p_label, p_ref, p_amt, p_stage, p_method = spec["pending_rcpt"]
                if not db.query(Payment).filter(Payment.transaction_reference == p_ref).first():
                    db.add(
                        Payment(
                            user_id=bp.user_id,
                            booking_id=bk.id,
                            milestone_id=target_ms.id if target_ms else None,
                            receipt_number=None,
                            transaction_reference=p_ref,
                            payment_stage=p_stage,
                            amount=p_amt,
                            payment_method=p_method,
                            bank_name="SBI Perundurai",
                            status="PENDING",
                            payment_date=now - timedelta(hours=4),
                            notes="Buyer uploaded UPI UTR awaiting Accounts verification",
                        )
                    )

            # Single-level RERA Brokerage ledger (2%-5% flat on direct booking, Sec 194H 5% TDS)
            if cp and not db.query(BrokerageRecord).filter(BrokerageRecord.booking_id == bk.id).first():
                gross = (total_val * spec["rate"] / Decimal("100.00")).quantize(Decimal("0.01"))
                tds = (gross * Decimal("5.00") / Decimal("100.00")).quantize(Decimal("0.01"))
                net = (gross - tds).quantize(Decimal("0.01"))
                db.add(
                    BrokerageRecord(
                        channel_partner_id=cp.id,
                        booking_id=bk.id,
                        sale_value=total_val,
                        brokerage_rate_percent=spec["rate"],
                        gross_brokerage=gross,
                        tds_rate_percent=Decimal("5.00"),
                        tds_amount=tds,
                        net_payable=net,
                        status=spec["brokerage_status"],
                        approved_by=accounts_user.id if spec["brokerage_status"] in ("APPROVED", "PAID") else None,
                        payout_reference=f"UTR-{spec['booking_number'][-4:]}" if spec["brokerage_status"] == "PAID" else None,
                        payout_date=(now - timedelta(days=1)) if spec["brokerage_status"] == "PAID" else None,
                        notes=f"Single-level RERA agent brokerage ({spec['rate']}%) on direct plot sale",
                    )
                )
    db.flush()

    # CRM Enquiries (5 realistic Perundurai leads across HOT / WARM / COLD)
    enquiries_spec = [
        ("Ramesh Kandasamy", "9894112201", "ramesh.k@example.com", "Sri Ram City Royal Enclave Phase-I", Decimal("1800000.00"), "SITE_VISIT_SCHEDULED", "[TEMP:HOT] Ready for Plot #09 North-East corner token advance after family site visit."),
        ("Vigneshwaran P.", "9894112202", "vignesh.nri@example.com", "Perundurai Organic Farm Estates", Decimal("4500000.00"), "NEGOTIATION", "[TEMP:HOT] Seeking 15-cent Agro Farmland + drip irrigation package near Kanjikovil."),
        ("Suganya Balasubramanian", "9894112203", "suganya.b@example.com", "Green Meadows DTCP Layout Phase-II", Decimal("1400000.00"), "CONTACTED", "[TEMP:WARM] Requested DTCP approval copy & SBI plot loan brochure via WhatsApp."),
        ("Sathish Kumar M.", "9894112204", "sathish.erode@example.com", "Sri Ram City Royal Enclave Phase-I", Decimal("1800000.00"), "NEW", "[TEMP:WARM] Walk-in enquiry from Erode town; prefers 1500 sq.ft East-facing residential plot."),
        ("Revathi Sundaresan", "9894112205", "revathi.s@example.com", "Green Meadows DTCP Layout Phase-II", Decimal("1200000.00"), "NEW", "[TEMP:COLD] Comparing investment plots near Perundurai SIPCOT Phase-II."),
    ]
    enquiries_by_phone = {e.prospect_phone: e for e in db.query(Enquiry).all()}
    for name, phone, email, proj, budget, e_status, notes in enquiries_spec:
        if phone not in enquiries_by_phone:
            enq = Enquiry(
                prospect_name=name,
                prospect_phone=phone,
                prospect_email=email,
                interested_project=proj,
                preferred_budget=budget,
                status=e_status,
                assigned_staff_id=sales_user.id,
                notes=notes,
            )
            db.add(enq)
            db.flush()
            enquiries_by_phone[phone] = enq

    # CRM Site Visits (4 visits including Today's visit for Owner KPI!)
    visits_spec = [
        ("Ramesh Kandasamy", "9894112201", "ramesh.k@example.com", "Sri Ram City Royal Enclave Phase-I", "Plot #09", now + timedelta(hours=2), True, "Perundurai Bus Stand", "CONFIRMED", None, "Client arriving with family at 4 PM"),
        ("Vigneshwaran P.", "9894112202", "vignesh.nri@example.com", "Perundurai Organic Farm Estates", "Farm Estate #01", now + timedelta(minutes=90), True, "Erode Junction Railway Station", "SCHEDULED", None, "Inspecting soil report & coconut orchard boundary"),
        ("Sathish Kumar M.", "9894112204", "sathish.erode@example.com", "Sri Ram City Royal Enclave Phase-I", "Plot #08", now + timedelta(days=1), False, None, "SCHEDULED", None, "Morning direct site inspection"),
        ("Lakshmi Narayanan", "9842220002", "lakshmi.buyer@sriramcity.com", "Sri Ram City Royal Enclave Phase-I", "Plot #04", now - timedelta(days=3), False, None, "COMPLETED", "Impressed with 40 ft blacktop road and EB poles", "Converted to Sale Agreement stage"),
    ]
    for c_name, c_phone, c_email, p_name, p_num, dt, pickup, p_loc, v_status, feedback, s_notes in visits_spec:
        if not db.query(SiteVisit).filter(SiteVisit.customer_phone == c_phone, SiteVisit.project_name == p_name).first():
            pl = plots_by_num.get(p_num)
            enq = enquiries_by_phone.get(c_phone)
            db.add(
                SiteVisit(
                    user_id=sales_user.id,
                    enquiry_id=enq.id if enq else None,
                    plot_id=pl.id if pl else None,
                    customer_name=c_name,
                    customer_phone=c_phone,
                    customer_email=c_email,
                    project_name=p_name,
                    scheduled_datetime=dt,
                    pickup_required=pickup,
                    pickup_location=p_loc,
                    status=v_status,
                    assigned_staff_id=sales_user.id,
                    feedback=feedback,
                    staff_notes=s_notes,
                )
            )
    db.flush()

    # Soil Health Reports & Managed Estate Add-ons (/api/v1/soil/*)
    soil_reports_by_sf = {sr.survey_number: sr for sr in db.query(SoilTestRequest).all()}
    soil_specs = [
        {
            "sf": "S.F. No. 142/1A",
            "plot_num": "Plot #03",
            "booking_num": "SRC-BK-2026-0001",
            "buyer_code": "SRC-BUY-2026-0001",
            "site": "Sri Ram City Royal Enclave Phase-I, Perundurai",
            "cat": "GEOTECHNICAL",
            "purpose": "VILLA_FOUNDATION",
            "status": "COMPLETED",
            "bearing": "285 kN/m2 (Safe for G+1 RCC)",
            "ph": Decimal("7.10"),
            "oc": Decimal("0.72"),
            "n": Decimal("242.00"),
            "p": Decimal("19.50"),
            "k": Decimal("295.00"),
            "ec": Decimal("0.34"),
            "grade": "OPTIMAL",
            "crops": "Coconut (Chowghat Orange), Guava, Mango border",
            "notes": "SBC 285 kN/m2 at 1.5m depth; ideal for G+1 residential villa footing without piling.",
        },
        {
            "sf": "S.F. No. 89/2B",
            "plot_num": "Farm Estate #04",
            "booking_num": "SRC-BK-2026-0004",
            "buyer_code": "SRC-BUY-2026-0008",
            "site": "Perundurai Organic Farm Estates, Kanjikovil Road",
            "cat": "COMBINED",
            "purpose": "ORGANIC_ORCHARD",
            "status": "COMPLETED",
            "bearing": "225 kN/m2 (Firm Agro Loam)",
            "ph": Decimal("6.90"),
            "oc": Decimal("0.88"),
            "n": Decimal("268.00"),
            "p": Decimal("22.00"),
            "k": Decimal("318.00"),
            "ec": Decimal("0.28"),
            "grade": "OPTIMAL",
            "crops": "Dwarf Coconut, Alphonso Mango, Jamun, Papaya, Organic Turf",
            "notes": "High organic carbon 0.88% suitable for zero-tillage drip orchard + country farmhouse plinth.",
        },
        {
            "sf": "S.F. No. 204/3B",
            "plot_num": "Plot #18",
            "booking_num": "SRC-BK-2026-0006",
            "buyer_code": "SRC-BUY-2026-0010",
            "site": "Green Meadows DTCP Layout Phase-II, Ingur",
            "cat": "AGRO_SOIL_HEALTH",
            "purpose": "KITCHEN_GARDEN",
            "status": "PENDING",
            "bearing": None,
            "ph": None,
            "oc": None,
            "n": None,
            "p": None,
            "k": None,
            "ec": None,
            "grade": None,
            "crops": None,
            "notes": "Core sample collected from Ingur Phase-II; lab NPK & SBC report awaited.",
        },
    ]
    for s in soil_specs:
        if s["sf"] not in soil_reports_by_sf:
            pl = plots_by_num.get(s["plot_num"])
            bk = bookings_by_num.get(s["booking_num"])
            bp = buyers_by_code.get(s["buyer_code"])
            sr = SoilTestRequest(
                user_id=bp.user_id if bp else field_user.id,
                plot_id=pl.id if pl else None,
                booking_id=bk.id if bk else None,
                customer_name=bp.full_name if bp else "Site Engineering Dept",
                customer_phone=bp.mobile_number if bp else "9842100013",
                customer_email=bp.email if bp else "estate.engineer@sriramcity.com",
                site_location=s["site"],
                survey_number=s["sf"],
                district="Erode",
                test_category=s["cat"],
                purpose=s["purpose"],
                status=s["status"],
                bearing_capacity_measured=s["bearing"],
                ph_level=s["ph"],
                organic_carbon_percent=s["oc"],
                nitrogen_kg_ha=s["n"],
                phosphorus_kg_ha=s["p"],
                potassium_kg_ha=s["k"],
                electrical_conductivity=s["ec"],
                soil_health_grade=s["grade"],
                recommended_crops=s["crops"],
                engineer_recommendations=s["notes"],
            )
            db.add(sr)
            db.flush()
            soil_reports_by_sf[s["sf"]] = sr

    estate_addons_spec = [
        ("SRC-EST-2026-001", "SRC-BK-2026-0004", "Farm Estate #04", "SRC-BUY-2026-0008", "S.F. No. 89/2B", "FARMHOUSE_CONSTRUCTION", "2BHK Vaastu Country Farmhouse", {"summary": "Exposed brick elevation, terracotta roof, rainwater harvesting sump & verandah", "builtup_sqft": 1150}, Decimal("1450000.00"), "IN_PROGRESS", 65, 45, "Roof slab cured; plumbing & solar inverter conduits underway"),
        ("SRC-EST-2026-002", "SRC-BK-2026-0004", "Farm Estate #04", "SRC-BUY-2026-0008", "S.F. No. 89/2B", "FRUIT_AGRO_PLANTATION", "45-Sapling Organic Coconut & Mango Orchard", {"summary": "Deep-pit bio-compost filling with 25 Chowghat Coconut + 20 Alphonso Mango saplings", "saplings": 45}, Decimal("185000.00"), "COMPLETED", 100, -10, "Monthly organic neem cake & panchagavya schedule active"),
        ("SRC-EST-2026-003", "SRC-BK-2026-0001", "Plot #03", "SRC-BUY-2026-0001", "S.F. No. 142/1A", "DRIP_IRRIGATION", "Automated Netafim Micro-Drip Grid", {"summary": "Timer-controlled 16mm inline drip lines covering perimeter plantation", "zones": 4}, Decimal("92000.00"), "IN_PROGRESS", 80, 15, "Pressure manifold tested; final timer calibration pending"),
        ("SRC-EST-2026-004", "SRC-BK-2026-0002", "Plot #04", "SRC-BUY-2026-0002", "S.F. No. 142/1A", "SOLAR_SETUP", "3kW Solar Perimeter & Gate Lighting Kit", {"summary": "Off-grid LiFePO4 battery bank with 8 LED garden bollard posts", "capacity_kw": 3}, Decimal("165000.00"), "PLANNED", 15, 60, "Foundation poles marked along North-East compound wall"),
    ]
    for code, b_num, p_num, buyer_c, sr_sf, a_type, title, scope, cost, m_stat, pct, target_days, notes in estate_addons_spec:
        if not db.query(EstateAddonProject).filter(EstateAddonProject.addon_code == code).first():
            bk = bookings_by_num.get(b_num)
            pl = plots_by_num.get(p_num)
            bp = buyers_by_code.get(buyer_c)
            sr = soil_reports_by_sf.get(sr_sf)
            if bk and pl and bp:
                db.add(
                    EstateAddonProject(
                        addon_code=code,
                        booking_id=bk.id,
                        plot_id=pl.id,
                        buyer_user_id=bp.user_id,
                        latest_soil_report_id=sr.id if sr else None,
                        addon_type=a_type,
                        package_title=title,
                        scope_details=scope,
                        estimated_cost=cost,
                        milestone_status=m_stat,
                        completion_percent=pct,
                        target_completion_date=today + timedelta(days=target_days),
                        maintenance_notes=notes,
                    )
                )

    # Private Buyer KYC & Conveyance Document Vault records (/api/v1/verification)
    vault_docs = [
        ("Murugesan S. - Verified Aadhaar eKYC", "KYC_AADHAAR", "SRC-BUY-2026-0001", "SRC-BK-2026-0001", "KYC-AADHAAR-0001", "UIDAI e-KYC Portal", "/vault/kyc/murugesan-aadhaar.pdf", "VERIFIED", True),
        ("Murugesan S. - Registered Sale Deed Copy", "SALE_DEED", "SRC-BUY-2026-0001", "SRC-BK-2026-0001", "DEED-PER-2026-1192", "Sub-Registrar Office, Perundurai", "/vault/deeds/plot03-sale-deed.pdf", "VERIFIED", True),
        ("Murugesan S. - Computerized Patta Transfer", "PATTA", "SRC-BUY-2026-0001", "SRC-BK-2026-0001", "PATTA-2026-142-1A", "Perundurai Taluk Tahsildar", "/vault/patta/plot03-patta.pdf", "VERIFIED", True),
        ("Lakshmi Narayanan - Registered Sale Agreement", "SALE_AGREEMENT", "SRC-BUY-2026-0002", "SRC-BK-2026-0002", "AGMT-PER-2026-041", "Sri Ram City Legal Desk", "/vault/agreements/plot04-sale-agreement.pdf", "VERIFIED", True),
        ("Meenakshi Velu - Aadhaar Card Pending Check", "KYC_AADHAAR", "SRC-BUY-2026-0007", None, "KYC-AADHAAR-0007", "UIDAI Buyer Upload", "/vault/kyc/meenakshi-aadhaar.pdf", "PENDING", False),
    ]
    for title, d_type, buyer_c, b_num, ref_no, auth, url, v_stat, is_ver in vault_docs:
        if not db.query(DocumentRecord).filter(DocumentRecord.approval_number == ref_no).first():
            bp = buyers_by_code.get(buyer_c)
            bk = bookings_by_num.get(b_num) if b_num else None
            if bp:
                db.add(
                    DocumentRecord(
                        title=title,
                        document_type=d_type,
                        layout_project_id=bk.plot.layout_project_id if (bk and bk.plot) else None,
                        buyer_id=bp.id,
                        booking_id=bk.id if bk else None,
                        uploaded_by=sales_user.id,
                        project_name="Perundurai Estate & Plot Conveyance",
                        approval_number=ref_no,
                        issuing_authority=auth,
                        document_date=today - timedelta(days=5),
                        file_url=url,
                        file_size_bytes=248120,
                        is_public=False,
                        verification_status=v_stat,
                        is_verified=is_ver,
                        verified_by=accounts_user.id if is_ver else None,
                        description=f"Seeded buyer vault record for {bp.full_name}",
                    )
                )


def run():
    print("=" * 72)
    print("SRI RAM CITY RERA REAL ESTATE & MANAGED FARMLAND ERP SEEDING")
    print("=" * 72)
    sync_schema()
    db = SessionLocal()
    try:
        seed_roles_and_permissions(db)
        seed_soil_master(db)
        seed_layouts_plots_and_documents(db)
        seed_sample_customers_and_hierarchy(db)
        print("=" * 72)
        print("RERA ERP DATABASE SEEDING COMPLETED SUCCESSFULLY")
        print("=" * 72)
    finally:
        db.close()


if __name__ == "__main__":
    run()
