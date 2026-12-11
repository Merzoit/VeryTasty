"""Rebuild the initial MAX installer payload from the current source files."""
import gzip
import io
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = [
    'infra/systemd/verytasty-max-orders.service',
    'infra/systemd/verytasty-max-orders.timer',
    'apps/web/src/lib/api-client.ts',
    'apps/web/src/app/admin-panel/AdminPanelRoute.tsx',
    'apps/web/src/app/checkout/page.tsx',
    'apps/web/src/app/admin-panel/login/page.tsx',
    'apps/web/src/app/admin-panel/orders/page.tsx',
    'apps/api/apps/notifications/max_orders.py',
    'apps/api/apps/orders/services.py',
    'apps/api/apps/orders/views.py',
    'apps/api/apps/notifications/management/__init__.py',
    'apps/api/apps/notifications/management/commands/__init__.py',
    'apps/api/apps/notifications/management/commands/send_max_orders.py',
]

if __name__ == '__main__':
    with (ROOT / 'infra/max-release.tgz').open('wb') as output:
        with gzip.GzipFile(filename='', mode='wb', fileobj=output, mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode='w') as archive:
                for name in sorted(FILES):
                    data = (ROOT / name).read_bytes()
                    member = tarfile.TarInfo(name)
                    member.size = len(data)
                    member.mode = 0o644
                    archive.addfile(member, io.BytesIO(data))
    print('Rebuilt infra/max-release.tgz from current source files.')
