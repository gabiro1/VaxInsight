import pytest
from types import SimpleNamespace
from app.services.answer_format import RANGES, checked_answer, complexity, render
from app.services.vaxinfo_qa import local_answer, retrieve_context

cases = [
    ("What is a vaccine?", "simple"),
    ("Why do vaccines require multiple doses?", "moderate"),
    ("How do vaccines work inside the body?", "detailed"),
    ("Can vaccines cause infertility?", "complex"),
    ("What side effects are common after vaccination?", "safety"),
]


@pytest.mark.parametrize("q,level", cases)
def test_limits(q, level):
    assert complexity(q) == level
    low, high = RANGES[level]
    for n in [low, high, low - 1, high + 1]:
        a = render(["word " * (n - 5)] + ["word"] * 5, "1")
        context = [dict(source="https://www.who.int/example")]
        if n in [low, high]:
            assert "who.int" in checked_answer(a, q, context)
        else:
            with pytest.raises(ValueError):
                checked_answer(a, q, context)
    with pytest.raises(ValueError):
        checked_answer(render(["word " * 20] * 6, "2"), q, context)


@pytest.mark.parametrize("q,level", cases)
def test_local(q, level):
    if level == "complex":
        q = "How do vaccines work? Why are some doses repeated?"
    a = local_answer(
        SimpleNamespace(content=q, topic=None, language="en"), retrieve_context(q)
    ).answer
    count = sum(len(part.partition("\n")[2].split()) for part in a.split("### ")[1:-1])
    low, high = RANGES[level]
    assert low <= count <= high
    assert a.count("### ") == 7
