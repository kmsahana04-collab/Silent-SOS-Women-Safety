"""WSGI config for silent_sos_project."""
import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'silent_sos_project.settings')
application = get_wsgi_application()
