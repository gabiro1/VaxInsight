"""Create a 12-hour local Expo review code. Running again revokes the old code."""
import hashlib
import secrets
from pathlib import Path

code = "".join(secrets.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(12))
grant = Path.home() / ".vaxinfo" / "article-preview.sha256"
grant.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
grant.write_text(hashlib.sha256(code.encode()).hexdigest(), encoding="ascii")
print(code)
