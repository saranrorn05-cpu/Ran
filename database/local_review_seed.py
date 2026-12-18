"""Bootstrap the isolated local review database; never update existing accounts."""
from getpass import getpass
import secrets
from email_validator import EmailNotValidError, validate_email

from config import MYSQL_DATABASE
from database.database import get_db, run_in_transaction
from database.restore_preview_catalog import restore
from database.seed import SEED_COLLECTIONS, seed


def main():
    if MYSQL_DATABASE != "kc_store_local_review":
        raise SystemExit("Refusing to run outside kc_store_local_review.")
    db = get_db()
    if any(db[name].count_documents({}) for name in SEED_COLLECTIONS):
        print("Review database already contains data. No accounts or products changed.")
        return
    used = set()
    roles = {"admin": "Admin", "restaurant": "Farm Manager", "staff": "Staff", "customer": "Customer"}
    credentials = {}
    print("Create local test accounts. These passwords are not written to files.")
    for key, role in roles.items():
        while True:
            try:
                email = validate_email(input(f"{role} email: ").strip(), check_deliverability=False).normalized.lower()
                if email in used:
                    print("Use a different email for each role.")
                    continue
            except EmailNotValidError:
                print("Enter a valid email address.")
                continue
            password = getpass(f"{role} password (at least 12 characters): ")
            if len(password) < 12 or password != getpass("Confirm password: "):
                print("Password is too short or confirmation does not match.")
                continue
            used.add(email)
            credentials[key] = email, password
            break
    credentials["delivery"] = (f"disabled-{secrets.token_hex(12)}@example.com", secrets.token_urlsafe(36))
    seed(credentials=credentials)
    result = run_in_transaction(lambda: restore(db, apply=True, activate_samples=True))
    print("Review catalog imported:", result)


if __name__ == "__main__":
    main()
