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
s=s.replace('>백업 관리</button>','>설정·백업</button>').replace('<h2>기록 백업</h2>','<h2>설정·백업</h2>')
s=s.replace('<p class="error" id="backupError"', '<div class="backup-actions"><button class="quiet" id="habitGoal" type="button">위젯 운동 목표</button></div><p class="editor-hint">홈 화면에서 오늘한칸 위젯을 추가해요. 목표가 없으면 이번 달 운동일을 보여줘요.</p><p class="error" id="backupError"')
p.write_text(s)
