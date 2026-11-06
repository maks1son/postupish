#!/usr/bin/env python3
"""Install the loopback-only product + Gmail service; never publish private data."""
import argparse, json, os, pathlib, plistlib, shutil, subprocess, time, urllib.request

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--assets-only', action='store_true', help='Update a frontend build without restarting mail tracking.')
options = parser.parse_args()

project = pathlib.Path(__file__).resolve().parents[1]
support = pathlib.Path.home() / 'Library/Application Support'
runtime = support / 'PostupishService'
public = support / 'PostupishPreview'
private = runtime / '.local'
agent = pathlib.Path.home() / 'Library/LaunchAgents/local.postupish.preview.plist'
node = shutil.which('node') or str(pathlib.Path.home() / '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node')
if not pathlib.Path(node).is_file() or not (project / 'dist/index.html').is_file():
    raise SystemExit('Build the site and install Node before installing the service.')
backup = agent.read_bytes() if agent.exists() else None
def copy_assets():
    public.mkdir(parents=True, exist_ok=True)
    for item in (project / 'dist').iterdir():
        if item.name == 'index.html': continue
        target = public / item.name
        if item.is_dir(): shutil.copytree(item, target, dirs_exist_ok=True)
        else: shutil.copy2(item, target)
    for target in [public / 'index.html', public / 'app/index.html']:
        target.parent.mkdir(exist_ok=True)
        temp = target.with_suffix('.tmp')
        shutil.copyfile(project / 'dist/index.html', temp)
        os.replace(temp, target)

if options.assets_only:
    copy_assets()
    print(json.dumps({'assets_updated': True, 'service_restarted': False}))
    raise SystemExit(0)
runtime.mkdir(parents=True, exist_ok=True, mode=0o700)
private.mkdir(exist_ok=True, mode=0o700)
os.chmod(private, 0o700)
for relative in ['server/local-server.ts', 'server/gmail-service.ts', 'server/mail-content.ts', 'server/olympiad-mail.ts', 'server/hse-mail.ts', 'src/components/product/tracking-providers.ts']:
    target = runtime / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(project / relative, target)
(runtime / 'package.json').write_text('{"type":"module","private":true}\n')
# Initial migration only. The service copy becomes authoritative, including token refreshes.
# A marker prevents resurrecting revoked credentials on a later installation.
marker = private / 'migration-v1'
if not marker.exists():
    for relative in ['gmail-client.json', 'gmail/key', 'gmail/connection']:
        source, target = project / '.local' / relative, private / relative
        if source.is_file() and not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            shutil.copyfile(source, target)
            os.chmod(target, 0o600)
    marker.write_text('Migrated local OAuth storage; do not repeat.\n')
    os.chmod(marker, 0o600)
# Copy new assets before switching HTML, avoiding missing chunks on an open page.
copy_assets()
configuration = {
    'Label': 'local.postupish.preview',
    'ProgramArguments': [node, '--experimental-strip-types', str(runtime / 'server/local-server.ts')],
    'WorkingDirectory': str(runtime),
    'EnvironmentVariables': {'POSTUPISH_STATIC_DIR': str(public), 'POSTUPISH_DATA_DIR': str(private)},
    'KeepAlive': True, 'RunAtLoad': True, 'ThrottleInterval': 3,
    'StandardOutPath': str(private / 'service.log'), 'StandardErrorPath': str(private / 'service-error.log'),
}
domain = f'gui/{os.getuid()}'
agent.parent.mkdir(exist_ok=True)
def bootstrap():
    # launchd can still be removing the previous job immediately after bootout.
    # Retry the bootstrap, keeping rollback available, instead of declaring failure.
    for attempt in range(16):
        result = subprocess.run(['launchctl', 'bootstrap', domain, str(agent)], capture_output=True)
        if result.returncode == 0: return
        if attempt == 15: result.check_returncode()
        time.sleep(.25)
if backup:
    (private / 'previous-launch-agent.plist').write_bytes(backup)
subprocess.run(['launchctl', 'bootout', f'{domain}/local.postupish.preview'], capture_output=True)
try:
    agent.write_bytes(plistlib.dumps(configuration))
    bootstrap()
    for attempt in range(40):
        try:
            with urllib.request.urlopen('http://127.0.0.1:5173/api/gmail/status', timeout=1) as response:
                status = json.load(response)
            print(json.dumps({'installed':True, 'configured':status['configured'], 'connected':status['connected'], 'syncing':status['syncing']}, ensure_ascii=False))
            break
        except Exception:
            if attempt == 39: raise RuntimeError('The new service did not become ready.')
            time.sleep(.25)
except Exception:
    subprocess.run(['launchctl', 'bootout', f'{domain}/local.postupish.preview'], capture_output=True)
    if backup:
        agent.write_bytes(backup)
        bootstrap()
    raise
