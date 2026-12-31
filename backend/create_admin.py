from getpass import getpass

from sqlalchemy import select

from backend.app.database import Base, SessionLocal, engine
from backend.app.models import AdminUser, Role
from backend.app.security import hash_password


def main() -> None:
    email = input("First administrator email: ").strip().lower()
    if "@" not in email or len(email) > 254:
        raise SystemExit("Enter a valid email address.")
    password = getpass("Password (12+ characters): ")
    if len(password) < 12:
        raise SystemExit("Choose a password with at least 12 characters.")
    if password != getpass("Confirm password: "):
        raise SystemExit("Passwords did not match.")

    Base.metadata.create_all(bind=engine)
    with SessionLocal.begin() as db:
        admin_role = db.scalar(select(Role).where(Role.slug == "admin"))
        if admin_role is None:
            admin_role = Role(name="Administrator", slug="admin", permissions=["*"])
            db.add(admin_role)
            db.flush()
        if db.scalar(select(AdminUser.id).limit(1)) is not None:
            raise SystemExit("An administrator already exists. Use the dashboard to manage accounts.")
        if db.scalar(select(AdminUser.id).where(AdminUser.email == email)) is not None:
            raise SystemExit("An account already uses that email address.")
        db.add(AdminUser(email=email, password_hash=hash_password(password), role_id=admin_role.id))
    print(f"Administrator created: {email}")


if __name__ == "__main__":
    main()
