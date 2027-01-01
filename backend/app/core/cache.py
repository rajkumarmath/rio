import threading
from typing import Any, Dict, Optional
from cachetools import TTLCache


class ThreadSafeAppCache:
    """Thread-safe in-memory TTL cache with per-namespace invalidation and hit/miss metrics."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.directory: TTLCache = TTLCache(maxsize=256, ttl=120)
        self.analytics: TTLCache = TTLCache(maxsize=64, ttl=300)
        self.referrals: TTLCache = TTLCache(maxsize=128, ttl=120)
        self.cms: TTLCache = TTLCache(maxsize=32, ttl=300)
        self.hits = 0
        self.misses = 0

    def _bucket(self, namespace: str) -> TTLCache:
        if namespace == "directory":
            return self.directory
        if namespace == "analytics":
            return self.analytics
        if namespace == "referrals":
            return self.referrals
        if namespace == "cms":
            return self.cms
        raise KeyError(f"Unknown cache namespace: {namespace}")

    def get(self, namespace: str, key: Any) -> Optional[Any]:
        with self._lock:
            bucket = self._bucket(namespace)
            if key in bucket:
                self.hits += 1
                return bucket[key]
            self.misses += 1
            return None

    def set(self, namespace: str, key: Any, value: Any) -> None:
        with self._lock:
            bucket = self._bucket(namespace)
            bucket[key] = value

    def invalidate(self, *namespaces: str) -> None:
        with self._lock:
            for ns in namespaces:
                self._bucket(ns).clear()

    def stats(self) -> Dict[str, Any]:
        with self._lock:
            total = self.hits + self.misses
            hit_rate = round((self.hits / total) * 100.0, 2) if total > 0 else 0.0
            total_size = (
                len(self.directory)
                + len(self.analytics)
                + len(self.referrals)
                + len(self.cms)
            )
            total_maxsize = (
                self.directory.maxsize
                + self.analytics.maxsize
                + self.referrals.maxsize
                + self.cms.maxsize
            )
            return {
                "hits": self.hits,
                "misses": self.misses,
                "hit_rate_percent": hit_rate,
                "size": total_size,
                "maxsize": total_maxsize,
                "namespaces": {
                    "directory": {"size": len(self.directory), "maxsize": self.directory.maxsize, "ttl_seconds": 120},
                    "analytics": {"size": len(self.analytics), "maxsize": self.analytics.maxsize, "ttl_seconds": 300},
                    "referrals": {"size": len(self.referrals), "maxsize": self.referrals.maxsize, "ttl_seconds": 120},
                    "cms": {"size": len(self.cms), "maxsize": self.cms.maxsize, "ttl_seconds": 300},
                },
            }


app_cache = ThreadSafeAppCache()


def invalidate_alumni_caches() -> None:
    app_cache.invalidate("directory", "analytics")


def invalidate_referrals_caches() -> None:
    app_cache.invalidate("referrals")


def invalidate_cms_caches() -> None:
    app_cache.invalidate("cms")
