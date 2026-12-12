"""WSGI config for silent_sos_project."""
import os
from pathlib import Path
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'silent_sos_project.settings')
application = get_wsgi_application()

# Ensure ephemeral SQLite schema + seed incidents exist on Vercel cold starts
if os.environ.get('VERCEL') and not os.environ.get('DATABASE_URL'):
    _migrated_flag = Path('/tmp/.silent_sos_migrated')
    if not _migrated_flag.exists():
        from django.core.management import call_command
        call_command('migrate', interactive=False, verbosity=0)
        _migrated_flag.touch()
