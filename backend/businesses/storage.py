from pathlib import PurePosixPath

import cloudinary
import cloudinary.api
import cloudinary.uploader
import requests
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible


@deconstructible
class CloudinaryBusinessLogoStorage(Storage):
    """Persistent storage for business logos on Cloudinary."""

    def __init__(self):
        cloudinary.config(secure=True)

    @staticmethod
    def _public_id(name):
        return str(PurePosixPath(name).with_suffix(''))

    @staticmethod
    def _format(name):
        return PurePosixPath(name).suffix.lstrip('.') or None

    def _save(self, name, content):
        public_id = self._public_id(name)
        content.seek(0)
        result = cloudinary.uploader.upload(
            content,
            public_id=public_id,
            resource_type='image',
            overwrite=False,
            unique_filename=False,
            use_filename=False,
        )
        # Keep the image extension in Django's stored name so API responses
        # can send the correct Content-Type header.
        return f"{result['public_id']}.{result['format']}"

    def _open(self, name, mode='rb'):
        url, _ = cloudinary.utils.cloudinary_url(
            self._public_id(name),
            secure=True,
            resource_type='image',
            format=self._format(name),
        )
        response = requests.get(url, timeout=(3, 20))
        response.raise_for_status()
        return ContentFile(response.content, name=PurePosixPath(name).name)

    def delete(self, name):
        cloudinary.uploader.destroy(
            self._public_id(name),
            resource_type='image',
            invalidate=True,
        )

    def exists(self, name):
        try:
            cloudinary.api.resource(self._public_id(name), resource_type='image')
            return True
        except cloudinary.exceptions.NotFound:
            return False

    def url(self, name):
        url, _ = cloudinary.utils.cloudinary_url(
            self._public_id(name),
            secure=True,
            resource_type='image',
            format=self._format(name),
        )
        return url
