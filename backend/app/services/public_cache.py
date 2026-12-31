"""Only the shared, unfiltered reference library may enter Redis."""
import json
from functools import lru_cache

from app.core.config import settings
from app.services.vaxinfo_qa import public_knowledge


@lru_cache(maxsize=1)
def _client(url):
    from redis import Redis
    from redis.backoff import NoBackoff
    from redis.retry import Retry

    return Redis.from_url(url, socket_timeout=0.25, socket_connect_timeout=0.25,
                          retry=Retry(NoBackoff(), 0))


def cached_knowledge(*, topic=None, vaccine=None):
    if topic or vaccine or not settings.REDIS_URL:
        return public_knowledge(topic=topic, vaccine=vaccine)
    from redis.exceptions import RedisError

    key = "vaxinfo:knowledge:v2"
    try:
        client = _client(settings.REDIS_URL)
        raw = client.get(key)
        if raw:
            data = json.loads(raw)
            if isinstance(data, list) and all(isinstance(row, dict) and "source_urls" in row for row in data):
                return data
        data = public_knowledge()
        client.setex(key, 300, json.dumps(data))
        return data
    except (RedisError, ValueError, OSError):
        return public_knowledge()
