"""Unit tests for Chat Repository and Chat Service."""
import pytest
from app.db.repositories.chat_repo import ChatRepository
from app.services.chat_service import ChatService, generate_chat_title


def test_generate_chat_title():
    assert generate_chat_title("Can you help me analyze my resume?") == "Analyze my resume"
    assert generate_chat_title("What are my technical skills?") == "Technical skills"
    assert generate_chat_title("   ") == "Conversation"
    assert len(generate_chat_title("a" * 100)) <= 45


@pytest.mark.asyncio
async def test_create_and_list_sessions(db_session, test_user):
    repo = ChatRepository(db_session)
    svc = ChatService(repo)

    # Create session
    session = await svc.create_session(test_user.id, "Test Session")
    assert session.title == "Test Session"
    assert session.user_id == test_user.id

    # List sessions
    sessions = await svc.list_sessions(test_user.id)
    assert len(sessions) == 1
    assert sessions[0].id == session.id


@pytest.mark.asyncio
async def test_pin_archive_favorite_session(db_session, test_user):
    repo = ChatRepository(db_session)
    svc = ChatService(repo)

    session = await svc.create_session(test_user.id, "Original Title")

    # Pin & Favorite
    await repo.update_session(session.id, is_pinned=True, is_favorite=True)
    updated = await repo.get_session(session.id)

    assert updated.is_pinned is True
    assert updated.is_favorite is True


@pytest.mark.asyncio
async def test_duplicate_session(db_session, test_user):
    repo = ChatRepository(db_session)
    svc = ChatService(repo)

    session = await svc.create_session(test_user.id, "Original Chat")
    await repo.add_message(session.id, "user", "Hello assistant")
    await repo.add_message(session.id, "assistant", "Hello user")

    duplicated = await svc.duplicate_session(test_user.id, session.id)
    assert duplicated.title == "Original Chat (copy)"

    messages = await repo.get_messages(duplicated.id)
    assert len(messages) == 2
    assert messages[0].content == "Hello assistant"
    assert messages[1].content == "Hello user"
