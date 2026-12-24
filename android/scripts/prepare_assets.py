from pathlib import Path
import shutil,sys
source,dest=map(Path,sys.argv[1:3])
if dest.exists():shutil.rmtree(dest)
shutil.copytree(source,dest)
p=dest/"app.js"; s=p.read_text()
assert 'const TEST_SEED_ENABLED=true;' in s
s=s.replace('const TEST_SEED_ENABLED=true;','const TEST_SEED_ENABLED=false;')
a=s.index("$('export').onclick=()=>{"); b=s.index('/* v12: read-only exercise progress.',a)
replacement=Path(__file__).with_name("android-backup-bridge.js").read_text()
s=s[:a]+replacement+s[b:]
p.write_text(s)
p=dest/"index.html";s=p.read_text().replace('운동 기록은 현재 브라우저에만 저장돼요. 다른 기기로 옮기려면 백업을 내보내세요.','운동 기록은 현재 휴대폰 앱에만 저장돼요. 다른 기기로 옮기려면 백업을 내보내세요.').replace('운동 기록과 직접 등록한 종목은 이 브라우저에만 보관돼요.','운동 기록과 직접 등록한 종목은 이 앱에만 보관돼요.').replace('테스트 버전','Android 테스트')
s=s.replace(' target="_blank"','')
p.write_text(s)
