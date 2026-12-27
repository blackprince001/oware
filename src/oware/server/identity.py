"""Who a browser is, without knowing who the person is."""

import hashlib
import os

CLIENT_COOKIE = "oware_client"
CLIENT_SALT = os.environ.get("OWARE_CLIENT_SALT", "dev-salt-not-for-prod")


def hash_client(cookie: str | None) -> str | None:
  if cookie is None:
    return None
  return hashlib.sha256(f"{cookie}{CLIENT_SALT}".encode()).hexdigest()[:16]
