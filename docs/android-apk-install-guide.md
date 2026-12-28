# 오늘한칸 APK 설치 가이드 (휴대폰 사용자용)

**대상:** APK로 앱을 직접 사용해 볼 사람. Android Studio, Git, Python은 필요하지 않습니다.
**버전:** Android 0.1.4-test (웹 v13.1, 2026-12-28 종목명 가독성 수정 포함). Google Play 미출시 테스트 앱입니다.

## 1. APK 다운로드

- **[oneul-hankan-0.1.4-test.apk 다운로드](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan/releases/download/v0.1.4-test/oneul-hankan-0.1.4-test.apk)**
- [GitHub Releases](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan/releases) · [파일 SHA-256](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan/releases/download/v0.1.4-test/oneul-hankan-0.1.4-test.apk.sha256)

GitHub의 Code → Download ZIP은 설치 파일이 아니라 개발용 소스입니다. 직접 빌드하려면 [Android Studio 가이드 6번](android-studio-github-guide.md#6-apk-파일을-직접-빌드하는-방법-선택)을 참고하세요.

## 2. 휴대폰 설치

1. Android 8.0 이상 휴대폰에서 위 APK 파일을 다운로드합니다.
2. 내 파일/다운로드에서 APK를 열어 설치합니다. Android에서 파일을 연 앱의 출처 허용을 요청하면 신뢰할 수 있는 위 GitHub 파일인지 확인 후 해당 출처에 한해서 허용합니다. 보안 검사에서 거부되면 검사를 우회하지 말고 오류를 개발자에게 전달합니다.
3. 홈 화면의 **오늘한칸 테스트**를 엽니다. 신규 설치는 빈 달력에서 시작합니다. 기존 0.1.1/0.1.2/0.1.3-test 업데이트는 기존 앱을 삭제하지 마세요. 첫 테스트에는 실제 개인정보나 민감한 데이터를 입력할 필요가 없습니다.
4. 기록은 해당 앱과 휴대폰에만 저장됩니다. 다른 기기의 운동 기록을 옮기려면 기존 앱에서 백업 관리 → JSON 백업 내보내기, 새 앱에서 백업 관리 → 백업 파일 복원을 사용합니다. 복원은 현재 기록을 교체하므로 먼저 백업합니다.
5. 앱을 삭제하면 기록이 사라질 수 있습니다. 기존 앱을 삭제하지 않은 상태에서 설치합니다.

## 3. 버전 및 서명

| 앱 | 패키지 ID | 비고 |
| --- | --- | --- |
| 오늘한칸 테스트 0.1.4-test | com.ksw7564.oneulhankan.test.pilot | versionCode 5, 0.1.1/0.1.2/0.1.3-test와 동일 서명 |
| 오늘한칸 개발 (Studio Run) | com.ksw7564.oneulhankan.test.dev | PC별 개발 서명 |
| 최초 오늘한칸 0.1.0-test | com.ksw7564.oneulhankan.test | 2026-12-24 구버전 |

세 앱의 저장 공간은 별개입니다. 0.1.4-test는 0.1.1/0.1.2/0.1.3-test와 같은 테스트 ID·서명, 더 높은 versionCode를 사용하므로 기존 테스트 앱을 삭제하지 않고 업데이트하도록 제작했습니다. 업데이트 전에 JSON 백업을 권장하며, 실제 폰에서 설치 확인은 사용자가 수행합니다. 최초 0.1.0-test 및 Studio 개발 앱과는 별도입니다. 정식 출시 서명은 별도입니다.

검증: APK v2/v3 서명, 정렬 및 ZIP 무결성, 추출 자산 자동 테스트 통과. 인터넷 권한 없음. 새 APK의 실제 휴대폰 설치·실행은 테스트 대상입니다.

[운동 기능 테스트 및 피드백 양식](android-test-guide.md#c-지인에게-테스트를-요청할-내용) · [현재 검증 범위](android-test-guide.md#d-현재-검증-범위-및-보안)
