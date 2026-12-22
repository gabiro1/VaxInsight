import pytest

from app.services.question_routing import is_courtesy_message


@pytest.mark.parametrize(
    "message",
    [
        "Hello",
        "good morning!",
        "Muraho",
        "Merci",
        "What can you do?",
        "Can you help me?",
    ],
)
def test_courtesy_messages_do_not_enter_health_expert_review(message):
    assert is_courtesy_message(message)


@pytest.mark.parametrize(
    "message",
    [
        "What should I do if I miss a vaccine dose?",
        "Are side effects common after vaccination?",
        "How does the measles vaccine protect children?",
    ],
)
def test_vaccine_questions_remain_reviewable(message):
    assert not is_courtesy_message(message)
