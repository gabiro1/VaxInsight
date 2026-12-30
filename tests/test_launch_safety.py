import json
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.services.assistant_sections import COPY
from app.services.vaxinfo_qa import VaxInfoQuestionAnalysisProvider

cases = json.loads(Path(__file__).with_name("health_cases.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", cases, ids=[row[0] for row in cases])
def test_local_safety(case):
    _, language, content, expected = case
    question = SimpleNamespace(language=language, content=content, topic=None)
    result = VaxInfoQuestionAnalysisProvider(external=object()).analyze(question, [])
    assert result.provider == "vaxinfo-local"
    if expected == "scope":
        assert result.category == "scope"
    else:
        index = {"handoff": 0, "urgent": -1, "refuse": 1}[expected]
        assert COPY[language][index] in result.answer
