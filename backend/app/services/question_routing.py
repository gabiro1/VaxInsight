"""Local operational routing for newly submitted private questions."""
import re
from typing import Literal

Category = Literal["scheduling_access", "records", "general_information", "unclassified"]
RULE_VERSION = 1
CUES = {
    "scheduling_access": ("appointment", "opening hours", "rendez vous", "amasaha yo gufungura"),
    "records": ("vaccination record", "vaccination card", "carnet de vaccination", "ikarita y inkingo"),
    "general_information": ("general information", "informations générales", "amakuru rusange"),
}

_COURTESY_MESSAGES = {
    "hi",
    "hello",
    "hey",
    "hiya",
    "howdy",
    "good morning",
    "good afternoon",
    "good evening",
    "muraho",
    "bite",
    "amakuru",
    "thanks",
    "thank you",
    "thank u",
    "you're welcome",
    "you are welcome",
    "how are you",
    "how are you doing",
    "how is your day",
    "what can you do",
    "who are you",
    "what's your name",
    "what is your name",
    "what is vaxinfo",
    "can you help me",
    "help",
    "bye",
    "goodbye",
    "good night",
    "bonjour",
    "salut",
    "merci",
}


def is_courtesy_message(text: str) -> bool:
    """Identify social/courtesy messages that should not enter expert review."""

    normalized = re.sub(r"[!.?,\s]+$", "", text.strip().casefold())
    return normalized in _COURTESY_MESSAGES


def classify(text: str) -> str:
    words = " " + " ".join(re.findall(r"\w+", text.casefold())) + " "
    matches = [key for key, phrases in CUES.items() if any(f" {phrase} " in words for phrase in phrases)]
    return matches[0] if len(matches) == 1 else "unclassified"
