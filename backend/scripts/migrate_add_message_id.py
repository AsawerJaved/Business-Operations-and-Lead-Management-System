"""
Migration: Add message_id column to payments table.

Run this script after updating the models to add the Payment.message_id column.
  python -m scripts.migrate_add_message_id

For production, use Alembic instead.  This script is a quick dev/demo convenience.
"""
import sys
import os

# ensure project root is on sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text
from app.database import engine


def migrate():
    with engine.connect() as conn:
        # Check if column already exists
        result = conn.execute(text(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name = 'payments' AND column_name = 'message_id'"
        ))
        if result.fetchone():
            print("Column 'message_id' already exists in 'payments'. Nothing to do.")
            return

        print("Adding 'message_id' column to 'payments' table...")
        conn.execute(text(
            "ALTER TABLE payments ADD COLUMN message_id INTEGER UNIQUE REFERENCES messages(id)"
        ))
        conn.commit()
        print("Done. Column added successfully.")

        # Backfill: try to link existing payments to messages by proof_reference == media_url
        print("Attempting to backfill message_id from proof_reference...")
        conn.execute(text("""
            UPDATE payments p
            SET message_id = m.id
            FROM messages m
            WHERE p.proof_reference IS NOT NULL
              AND p.proof_reference != ''
              AND m.media_url = p.proof_reference
              AND p.message_id IS NULL
        """))
        conn.commit()
        print("Backfill complete.")


if __name__ == "__main__":
    migrate()
