from pathlib import Path
from zipfile import ZipFile
import json, hashlib
apk=Path('AquaFlow.apk')
with ZipFile(apk) as z:
    assert z.testzip() is None
    config=json.loads(z.read('assets/capacitor.config.json'))
    assert not config['server'].get('url') and not config['server']['cleartext']
    assert config['appId']=='in.aquaflow.store'
    files=[p for p in Path('android-dist').rglob('*') if p.is_file()]
    for f in files:
        assert z.read('assets/public/'+f.relative_to('android-dist').as_posix())==f.read_bytes(),f
    scripts=b''.join(f.read_bytes() for f in files if f.suffix=='.js')
    assert b'https://aquaflow-1e8c7.vercel.app/api/write' in scripts
    for name in z.namelist():
        assert not name.endswith(('.p12','.jks','.pass','test-accounts.json','backend.json','.env.live'))
        content=z.read(name)
        for s in (b'BEGIN PRIVATE KEY',b'@aquaflow.test',b'LocalDemo42!',b'localhost:5173',b'localhost:5175',b'@aquaflow-1e8c7.iam.gserviceaccount.com'):
            assert s not in content,name
    print('Verified',len(files),'bundled files, endpoint and private data exclusions')
print(hashlib.sha256(apk.read_bytes()).hexdigest())
