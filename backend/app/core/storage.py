import hashlib
import os
from abc import ABC, abstractmethod
from pathlib import Path
from typing import AsyncIterator, BinaryIO

from app.config import settings


class StorageBackend(ABC):
    @abstractmethod
    async def upload(self, key: str, data: BinaryIO, size: int | None = None) -> str:
        """Upload file-like object, return storage key."""

    @abstractmethod
    async def download_path(self, key: str) -> str:
        """Download to a local tmp path and return it."""

    @abstractmethod
    async def delete(self, key: str) -> None:
        pass

    @abstractmethod
    def public_url(self, key: str) -> str:
        pass


class LocalStorage(StorageBackend):
    def __init__(self, base_path: str = settings.local_storage_path):
        self.base = Path(base_path)
        self.base.mkdir(parents=True, exist_ok=True)

    async def upload(self, key: str, data: BinaryIO, size: int | None = None) -> str:
        dest = self.base / key
        dest.parent.mkdir(parents=True, exist_ok=True)
        hasher = hashlib.sha256()
        with open(dest, "wb") as f:
            while chunk := data.read(1024 * 1024):  # 1 MB chunks
                f.write(chunk)
                hasher.update(chunk)
        return key

    async def download_path(self, key: str) -> str:
        return str(self.base / key)

    async def delete(self, key: str) -> None:
        path = self.base / key
        if path.exists():
            path.unlink()

    def public_url(self, key: str) -> str:
        return f"/storage/{key}"


class MinIOStorage(StorageBackend):
    def __init__(self):
        from minio import Minio
        self.client = Minio(
            settings.minio_endpoint,
            access_key=settings.minio_access_key,
            secret_key=settings.minio_secret_key,
            secure=settings.minio_secure,
        )
        self.bucket = settings.minio_bucket
        self._ensure_bucket()

    def _ensure_bucket(self):
        if not self.client.bucket_exists(self.bucket):
            self.client.make_bucket(self.bucket)

    async def upload(self, key: str, data: BinaryIO, size: int | None = None) -> str:
        self.client.put_object(self.bucket, key, data, length=size or -1, part_size=10 * 1024 * 1024)
        return key

    async def download_path(self, key: str) -> str:
        import tempfile
        tmp = tempfile.mktemp(suffix=os.path.splitext(key)[1])
        self.client.fget_object(self.bucket, key, tmp)
        return tmp

    async def delete(self, key: str) -> None:
        self.client.remove_object(self.bucket, key)

    def public_url(self, key: str) -> str:
        return self.client.presigned_get_object(self.bucket, key)


def get_storage() -> StorageBackend:
    try:
        return MinIOStorage()
    except Exception:
        return LocalStorage()


storage: StorageBackend = LocalStorage()  # lazy init; replaced in main.py lifespan


async def compute_sha256(filepath: str) -> str:
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(1024 * 1024):
            hasher.update(chunk)
    return hasher.hexdigest()
