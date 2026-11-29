from io import BytesIO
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

    def _save(self, name, content):
        path = PurePosixPath(name)
        public_id = str(path.with_suffix(''))
        content.seek(0)
        result = cloudinary.uploader.upload(
            content,
            public_id=public_id,
            resource_type='image',
            overwrite=False,
            unique_filename=False,
            use_filename=False,
        )
        return result['public_id']

    def _open(self, name, mode='rb'):
        url, _ = cloudinary.utils.cloudinary_url(name, secure=True, resource_type='image')
        response = requests.get(url, timeout=(3, 20))
        response.raise_for_status()
        return ContentFile(response.content, name=PurePosixPath(name).name)

    def delete(self, name):
        cloudinary.uploader.destroy(name, resource_type='image', invalidate=True)

    def exists(self, name):
        try:
            cloudinary.api.resource(name, resource_type='image')
            return True
        except cloudinary.exceptions.NotFound:
            return False

    def url(self, name):
        url, _ = cloudinary.utils.cloudinary_url(name, secure=True, resource_type='image')
        return url
