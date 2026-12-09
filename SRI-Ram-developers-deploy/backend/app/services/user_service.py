from typing import Optional
from sqlalchemy.orm import Session
from backend.app.core.security import get_password_hash, verify_password
from backend.app.core.exceptions import AppException, ConflictException, NotFoundException, UnauthorizedException
from backend.app.core.roles import CUSTOMER, MEMBER, normalize_roles
from backend.app.models.auth import User, Role, UserProfile
from backend.app.schemas.user import UserCreate


class UserService:
    @staticmethod
    def get_by_email(db: Session, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email.lower().strip()).first()

    @staticmethod
    def authenticate(db: Session, email: str, password: str) -> User:
        user = UserService.get_by_email(db, email)
        if not user:
            raise UnauthorizedException("Invalid email or password")
        if not verify_password(password, user.hashed_password):
            raise UnauthorizedException("Invalid email or password")
        if not user.is_active:
            raise UnauthorizedException("Account is inactive")
        role_names = normalize_roles(role.name for role in user.roles)
        if MEMBER in role_names and not user.is_verified:
            raise UnauthorizedException("Membership account is pending approval")
        return user

    @staticmethod
    def create_user(db: Session, user_in: UserCreate) -> User:
        existing = UserService.get_by_email(db, user_in.email)
        if existing:
            raise ConflictException(f"User with email '{user_in.email}' already exists")

        # Self-registration always yields a CUSTOMER. Elevated roles can only be
        # granted by an administrator through a protected endpoint / script.
        default_role = db.query(Role).filter(Role.name == CUSTOMER).first()
        if not default_role:
            raise AppException("System roles are not seeded. Run scripts/seed_initial_roles.py", status_code=500, error_code="ROLES_NOT_SEEDED")
        member_role = db.query(Role).filter(Role.name == MEMBER).first()
        roles = [default_role]
        if member_role:
            roles.append(member_role)

        user = User(
            email=user_in.email.lower().strip(),
            phone=user_in.phone,
            hashed_password=get_password_hash(user_in.password),
            full_name=user_in.full_name,
            is_active=True,
            is_verified=False,
            roles=roles,
        )
        db.add(user)
        db.flush()

        # Initialize profile
        profile = UserProfile(user_id=user.id)
        db.add(profile)
        db.commit()
        db.refresh(user)
        return user

