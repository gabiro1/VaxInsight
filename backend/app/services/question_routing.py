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


def classify(text: str) -> str:
    words = " " + " ".join(re.findall(r"\w+", text.casefold())) + " "
    matches = [key for key, phrases in CUES.items() if any(f" {phrase} " in words for phrase in phrases)]
    return matches[0] if len(matches) == 1 else "unclassified"
