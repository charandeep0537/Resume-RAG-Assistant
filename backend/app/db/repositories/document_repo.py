"""
Document repository — data access layer for Document model.
"""
from typing import Optional

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Document


class DocumentRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(
        self,
        user_id: str,
        name: str,
        original_filename: str,
        file_path: str,
        file_size: int,
        mime_type: str = "application/pdf",
        doc_type: str = "resume",
        description: Optional[str] = None,
    ) -> Document:
        doc = Document(
            user_id=user_id,
            name=name,
            original_filename=original_filename,
            file_path=file_path,
            file_size=file_size,
            mime_type=mime_type,
            doc_type=doc_type,
            description=description,
        )
        self.db.add(doc)
        await self.db.flush()
        await self.db.refresh(doc)
        return doc

    async def get_by_id(self, doc_id: str) -> Optional[Document]:
        result = await self.db.execute(select(Document).where(Document.id == doc_id))
        return result.scalar_one_or_none()

    async def get_by_user(self, user_id: str, doc_type: Optional[str] = None) -> list[Document]:
        stmt = select(Document).where(Document.user_id == user_id)
        if doc_type:
            stmt = stmt.where(Document.doc_type == doc_type)
        stmt = stmt.order_by(Document.created_at.desc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def update_status(
        self, doc_id: str, status: str, chunk_count: int = 0, error_message: Optional[str] = None
    ) -> None:
        await self.db.execute(
            update(Document)
            .where(Document.id == doc_id)
            .values(status=status, chunk_count=chunk_count, error_message=error_message)
        )

    async def update_raw_text(self, doc_id: str, text: str) -> None:
        await self.db.execute(
            update(Document).where(Document.id == doc_id).values(raw_text=text)
        )

    async def update(self, doc_id: str, **kwargs) -> None:
        await self.db.execute(
            update(Document).where(Document.id == doc_id).values(**kwargs)
        )

    async def delete(self, doc_id: str) -> bool:
        doc = await self.get_by_id(doc_id)
        if not doc:
            return False
        await self.db.delete(doc)
        return True

    async def count_by_user(self, user_id: str) -> int:
        result = await self.db.execute(
            select(func.count()).select_from(Document).where(Document.user_id == user_id)
        )
        return result.scalar_one()

    async def count_all(self) -> int:
        result = await self.db.execute(select(func.count()).select_from(Document))
        return result.scalar_one()

    async def count_by_type(self) -> dict:
        result = await self.db.execute(
            select(Document.doc_type, func.count().label("count")).group_by(Document.doc_type)
        )
        return {row.doc_type: row.count for row in result.all()}
