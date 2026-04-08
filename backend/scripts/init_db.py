"""
Run once after `alembic upgrade head` to create the first admin user.
Usage: python scripts/init_db.py
"""
import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.database import AsyncSessionLocal
from app.models.db import User, UserRole
from app.core.security import hash_password
from sqlalchemy import select


async def main():
    email = input("Admin email: ").strip()
    name = input("Full name: ").strip()
    password = input("Password: ").strip()

    async with AsyncSessionLocal() as db:
        existing = await db.execute(select(User).where(User.email == email))
        if existing.scalar_one_or_none():
            print(f"User {email} already exists.")
            return

        user = User(
            email=email,
            full_name=name,
            hashed_password=hash_password(password),
            role=UserRole.ADMIN,
        )
        db.add(user)
        await db.commit()
        print(f"Admin user created: {email}")


if __name__ == "__main__":
    asyncio.run(main())
