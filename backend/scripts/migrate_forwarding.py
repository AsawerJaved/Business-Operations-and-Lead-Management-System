"""
Migration: Add forwarding/escalation columns.
- conversations.forwarded_to (nullable FK)
- messages.is_private (boolean, default false)
- Drop old conversations.escalated_to_admin if it exists

Run: python -m scripts.migrate_forwarding
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import text
from app.database import engine


def migrate():
    with engine.connect() as conn:
        # 1. Add forwarded_to to conversations
        r = conn.execute(text(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name='conversations' AND column_name='forwarded_to'"
        ))
        if not r.fetchone():
            print("Adding conversations.forwarded_to...")
            conn.execute(text(
                "ALTER TABLE conversations ADD COLUMN forwarded_to INTEGER REFERENCES users(id)"
            ))
            conn.commit()
        else:
            print("conversations.forwarded_to already exists.")

        # 2. Drop old escalated_to_admin if exists
        r = conn.execute(text(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name='conversations' AND column_name='escalated_to_admin'"
        ))
        if r.fetchone():
            print("Dropping old conversations.escalated_to_admin...")
            conn.execute(text("ALTER TABLE conversations DROP COLUMN escalated_to_admin"))
            conn.commit()

        # 3. Add is_private to messages
        r = conn.execute(text(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name='messages' AND column_name='is_private'"
        ))
        if not r.fetchone():
            print("Adding messages.is_private...")
            conn.execute(text(
                "ALTER TABLE messages ADD COLUMN is_private BOOLEAN NOT NULL DEFAULT FALSE"
            ))
            conn.commit()
        else:
            print("messages.is_private already exists.")

        print("Migration complete.")


if __name__ == "__main__":
    migrate()
