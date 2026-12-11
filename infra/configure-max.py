import getpass
import os
import re
from pathlib import Path

os.umask(0o077)
data = bytes.fromhex(getpass.getpass('MAX configuration (hex, hidden): ')).decode('utf-8')
config = dict(line.split('=', 1) for line in data.splitlines() if line)
assert set(config) == {'MAX_BOT_TOKEN', 'MAX_ORDER_RECIPIENT_ID', 'MAX_CA_FILE'}
assert re.fullmatch(r'[A-Za-z0-9_-]+', config['MAX_BOT_TOKEN'])
assert config['MAX_ORDER_RECIPIENT_ID'].isdigit()
assert config['MAX_CA_FILE'] == '/usr/local/share/verytasty/max-ca.pem'
p = Path('/tmp/verytasty-max.env')
p.write_text(data, encoding='utf-8')
p.chmod(0o600)
print('MAX configuration prepared')
