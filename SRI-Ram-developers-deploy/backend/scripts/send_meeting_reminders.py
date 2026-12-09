"""Cron entry point: python -m backend.scripts.send_meeting_reminders   (run every 10-15 minutes)."""
from backend.app.core.database import SessionLocal
from backend.app.services.meeting_reminder_service import run_reminders


def main() -> None:
    db = SessionLocal()
    try:
        result = run_reminders(db)
        db.commit()
        print(result)
    finally:
        db.close()


if __name__ == "__main__":
    main()
