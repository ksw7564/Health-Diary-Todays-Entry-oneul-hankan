# 오늘한칸 Google Play 출시 준비 가이드 (한국어 · Windows)

2026-12-28 기준. **아직 Google Play에 게시하지 않았습니다.** API 36 대응 및 배포용 빌드 검증은 진행했고, 계정 등록·정식 서명·Play Console 테스트·심사는 개발자 본인이 확인한 후 진행합니다. Play 정책은 변할 수 있으므로 실제 제출 시 링크의 최신 요건을 다시 확인하세요.

## 0. 현재 어디까지 되었는가?

| 항목 | 현재 상태 |
|---|---|
| API 36( Android 16 ) 컴파일 및 대상 SDK | 완료. minSdk 26 (Android 8 이상) 유지 |
| Android Studio 프로젝트 | AGP 8.10.1, Gradle Wrapper 8.11.1, JDK 17, Build-Tools 36.0.0 |
| 배포용 테스트 APK | 0.1.9-test, code 10, 기존 pilot ID/서명 유지. APK 파일 검증 완료 |
| Studio 개발 APK | 0.1.9에서 Gradle `assembleDebug` 성공. 기존 개발 ID 유지 |
| 정식 출시용 AAB 후보 | 0.1.9 위젯·제목 선택·숫자/유산소 개선 탑재 Gradle `bundleRelease` 및 bundletool 검증 완료. **미서명·미제출** |
| 기록 보호 및 기능 | 앱 내부 25개 웹 자산 검증. 정식 AAB의 테스트 배지 제거를 제외하고 동일. 신규 빈 달력, JSON 백업, 1일 1일지, 직전 비교/통계/필터 자동 테스트 통과 |
| Android 16 화면·실제 휴대폰 설치 | 미검증. 특히 시스템 바/키보드/뒤로 가기 검증 필요 |
| 위젯 | 0.1.7-test부터 제공. 주간 목표 설정과 완료일 계산 자동 테스트 통과; 실제 런처 검증 필요. [위젯 가이드](android-habit-widget-guide.md) |
| 정식 출시 자료 | 소개 문구·개인정보처리방침 초안·아이콘/그래픽 초안 준비. 최종 실제 스크린샷, 공개 문의 이메일/정책 URL 및 권리 검토 필요 |
| Google 계정·비용·테스트 트랙·심사 | 사용자 본인 진행 필요. 계정 등록 및 업로드 없음 |

**바로 다음 단계:** 본인 폰 또는 Android Studio의 API 36 가상 기기에서 아래 1~2단계를 먼저 완료. 기존 테스트 APK를 쓰는 친구는 업데이트하거나 기존 테스트 버전으로 계속 테스트할 수 있습니다. Google Play의 필수 비공개 테스트는 GitHub APK 테스트와 별개입니다.

## 1. Windows Android Studio에서 API 36 맞추기

기존 프로젝트의 `dist`만 복사해서는 Android의 SDK/Gradle/네이티브 변경이 적용되지 않습니다.

1. 기존 개발 앱 및 테스트 앱의 **설정·백업(이전 앱: 백업 관리) → JSON 내보내기**로 기록을 안전한 장소에 저장합니다. 기존 앱은 삭제하거나 데이터 초기화하지 않습니다.
2. [GitHub main](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan)에서 **Code → Download ZIP**을 누르고 새 폴더에 압축을 풉니다. 기존 로컬 수정은 별도 보관합니다.
3. Android Studio **File → Open**으로 새 폴더의 `android`(`settings.gradle`이 있는 폴더)를 엽니다. 같은 상위 폴더의 `dist/`도 유지합니다.
4. Android Studio 버전은 Meerkat(2024.3.1) 이상을 권장하고 AGP 8.10을 지원하는 Narwhal(2025.1.1) 이상을 사용합니다. 실제 지원 버전은 [AGP/Studio 호환표](https://developer.android.com/build/releases/about-agp)를 확인합니다.
5. **Tools → SDK Manager → SDK Platforms**에서 Android 16.0 (API Level 36)을 선택합니다. **SDK Tools → Show Package Details**에서 Android SDK Build-Tools **36.0.0**, Platform-Tools 및 필요시 Emulator를 설치합니다.
6. **File → Settings → Build, Execution, Deployment → Build Tools → Gradle**에서 Gradle JDK를 JDK 17(예: Eclipse Temurin 17)로 지정합니다. 저장소에 Gradle Wrapper 8.11.1이 있으므로 별도로 Gradle을 설치할 필요가 없습니다.
7. **Sync Project with Gradle Files**를 실행하고 Build에 오류가 없는지 확인합니다. 처음에는 인터넷 연결과 SDK 라이선스 확인이 필요합니다.
8. **Device Manager**에서 기존 Galaxy S25 API 36 가상 기기를 선택해 부팅합니다. 없다면 Create Device → API 36 시스템 이미지로 생성합니다. 상단 실행 구성 `app` 및 기기를 선택해 **Run ▶**.
9. 앱 이름 **오늘한칸 개발**과 달력이 나오는지 확인합니다. 이미 같은 PC의 동일 개발 앱으로 기록을 남겼다면 그대로인지 확인합니다. 다른 서명이나 최초 APK/테스트 APK 데이터는 자동 공유되지 않습니다.

[자세한 Studio ZIP 가이드](android-studio-github-guide.md) · [Android 16 SDK 설치 공식 안내](https://developer.android.com/about/versions/16/setup-sdk) · [AGP 8.10 호환표](https://developer.android.com/build/releases/agp-8-10-0-release-notes)

### 필사: 어떤 코드가 달라졌나?

| 파일 | 변경 사항 |
|---|---|
| `android/build-versions.properties` | 공통 SDK·버전·패키지 식별자 설정. Gradle과 pilot APK 스크립트가 같은 값을 읽음 |
| `android/app/build.gradle` | compileSdk 36 / targetSdk 36 / minSdk 26, 프로덕션 후보 ID 및 개발용 ID 유지 |
| `android/build.gradle` | AGP 8.7.3 → 8.10.1 |
| `android/gradle/wrapper/` | Gradle 8.9 → 8.11.1, 공식 배포 ZIP SHA-256 검증 |
| `MainActivity.java` | Android 16에서 강제 edge-to-edge: 시스템 바·카메라 영역·키보드 인셋을 루트 padding으로 반영하는 방식 유지. Android 13+ 뒤로 가기 콜백 등록, Android 8~12 기존 경로 유지 |
| `android/scripts/android-backup-bridge.js` | 시스템 뒤로 가기로 수정 중 일지를 닫을 때 저장하지 않은 변경 사항이 있으면 확인, 취소 시 편집 유지 |
| `android/scripts/build-test-apk.sh` | API 36 SDK와 공통 버전 설정 이용, 기존 pilot ID·서명 유지 |
| `android/scripts/test-packaged-assets.js` | 저장되지 않은 변경 사항에서 뒤로 가기 취소/확인 시 기존 데이터 유지 회귀 테스트 추가 |

**compileSdk**는 컴파일할 때 쓸 API, **targetSdk**는 앱이 어떤 Android 동작 기준을 따르는지, **minSdk**는 설치 가능한 최소 버전입니다. targetSdk를 36으로 바꿔도 Android 16 이상 기기에서만 실행되는 것이 아닙니다. [Android 16 동작 변경](https://developer.android.com/about/versions/16/behavior-changes-16)

## 2. 설치와 실제 기기 테스트

| 상황 | 확인해야 할 동작 |
|---|---|
| 0.1.8-test → 0.1.9-test | JSON 백업 후 삭제 없이 설치. 기존 일지/사용자 등록 종목이 남는지 |
| 신규 설치 | 빈 달력 (가상 기록이나 별도 테스트 표시 없음) |
| Android 16 화면 | 상태바·하단 제스처/3버튼 영역에 달력·저장 버튼이 가려지지 않는지, 가로/세로 및 큰 글자 |
| 제목 선택 | 가슴·삼두 복수 선택, 이전 삼두·가슴 추천, 직접 작성 제목/종목/메모 유지 |
| 키보드 | 한글 자동 추천, 종목명/제목 입력, 숫자 키보드, IME로 인해 저장 버튼이 가려지거나 스크롤이 막히지 않는지 |
| 뒤로 가기 | 사전/통계 닫기, 수정한 일지 뒤로 가기 → 취소하면 값 보존, 확인하면 미저장 변경만 버림, 달력에서 뒤로 가면 앱 종료 |
| 저장 | 과거/오늘 날짜 수정, 동일 날짜 한 일지 유지, 예정 완료 전환, 종목/세트 추가·나누기, 직전 기록 비교 |
| 오프라인 | 비행기 모드에서 검색·저장·재실행. JSON 내보내기/복원, 잘못된 파일 거부 |
| 통계 | 월/주 전환, 부위 필터, 성장 기록. 유산소 평균속도 계산 |
| 지인 의견 | 기종·Android 버전·발생 위치·기대한 것/실제 동작·불편한 터치. 개인정보는 가리고 공유 |

위젯의 Java 집계/Android 브리지 자동 테스트, 기본 앱 기능 자동 검증, APK 서명·정렬·ZIP, Gradle 빌드, bundletool 구조 확인을 완료했습니다. **실제 Android 화면/키보드/파일 선택기/기기 데이터 이전은 아직 확인하지 못했으므로 본인·테스터 실측 결과로 완료 처리해야 합니다.** 자동화 검증을 실제 휴대폰 테스트로 대신할 수 없습니다.

## 3. 정식 출시용 AAB 제작 (APK와 다름)

| 용도 | 앱 ID | 버전/키 |
|---|---|---|
| GitHub 테스트 APK | `com.ksw7564.oneulhankan.test.pilot` | 0.1.9-test, code 10, 기존 pilot 키 |
| Android Studio 실행 | `com.ksw7564.oneulhankan.test.dev` | 0.1.9-test-dev, PC 개발 서명 |
| Google Play 첫 출시 후보 | `com.ksw7564.oneulhankan` | 0.1.9, code 10, 정식 업로드 키 필요 |

최초 0.1.0-test 앱 ID는 `com.ksw7564.oneulhankan.test`로 별도입니다. 정식 앱 ID와 테스트 ID는 다르므로 Play 앱에 기존 기록을 자동으로 가져오지 않습니다. JSON 백업/복원으로 이전하세요. 정식 ID는 첫 업로드 전에 사용자 확인 필수이며, 등록 후에는 다른 패키지로 바꾸면 별도 앱이 됩니다.

### A. 미서명 AAB 확인 (개발용)
Android Studio Terminal을 열고 `android` 폴더에서 다음 명령을 실행합니다.

```powershell
.\gradlew.bat :app:assembleDebug
.\gradlew.bat :app:bundleRelease
```

개발 APK: `android/app/build/outputs/apk/debug/app-debug.apk`  
미서명 출시 후보 AAB: `android/app/build/outputs/bundle/release/app-release.aab`

0.1.9 위젯·제목 선택·숫자/유산소 개선 탑재 빌드에서 두 명령과 AAB의 bundletool validate가 성공했습니다. 미서명 AAB는 설치 파일이 아니며 Play Console에 그대로 제출하지 마세요.

### B. 정식 업로드 키 및 서명된 AAB (본인 진행)
1. **Build → Generate Signed Bundle / APK**를 선택 (메뉴가 안 보이면 Android Studio 전체 검색으로 찾기).
2. **Android App Bundle** 선택 → Next → Module: `app`.
3. 최초라면 **Create new…**를 눌러 업로드 전용 키스토어(`.jks` 등)를 사용자가 관리하는 안전한 경로에 생성. 기존 정식 업로드 키가 있다면 그 키를 사용. 테스트용/개발용 키를 재사용하지 않습니다.
4. 키스토어·alias·비밀번호·복구 정보를 안전하게 관리합니다. **GitHub, 채팅, APK와 함께 공개하지 않습니다.** 비밀번호를 README 또는 Gradle 파일에 평문으로 넣지 않습니다.
5. release 빌드를 선택하고 Finish/Generate. 출력 경로의 서명된 `.aab`를 확인합니다.
6. Play Console에서 첫 앱 업로드 전 [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756)을 검토합니다. 업로드 키는 개발자가 번들을 전달할 때 쓰며, 앱 서명 키는 Google Play가 설치본을 서명할 때 쓰는 별도 키입니다.
7. 최신 버전을 업로드할 때는 `versionCode`를 증가시킵니다. 예: 이미 code 10를 테스트 업로드했다면 다음에는 10. 패키지 ID와 정식 서명 연속성을 유지합니다.

[Android 공식 앱 서명](https://developer.android.com/studio/publish/app-signing) · [릴리스 준비/업로드 방법](https://support.google.com/googleplay/android-developer/answer/9859348)

## 4. Google Play Console 계정 등록 (본인 진행)

- [Play Console](https://play.google.com/console) 접속 → Google 계정 로그인 → 계정 유형 선택. 개인 개발이라면 개인 계정이 자연스럽지만 실제 사용 목적에 맞춰 선택합니다.
- **US$25 1회 등록비**가 있습니다. 결제액은 환율·카드사에 따라 달라질 수 있습니다. 이메일/신분/결제 수단 등은 본인이 입력하세요.
- 계정 및 본인 확인, 실제 Android 기기 확인이 요구될 수 있습니다. Play Console에 안내되는 QR과 모바일 앱을 이용합니다. 외부에 표시되는 개발자 정보 및 연락처를 사전에 확인하고 공개용 연락 이메일을 정합니다.
- [계정 등록 안내](https://support.google.com/googleplay/android-developer/answer/6112435) · [기기 확인](https://support.google.com/googleplay/android-developer/answer/14316361)
- 계정 생성·금액 결제 및 실제 정책 동의는 진행하지 않았습니다.

## 5. Play Console에서 새 앱 생성 및 기본 정보

1. Play Console 홈 → **Create app(앱 만들기)**. 기본 언어 한국어, 앱 이름 후보 '오늘한칸', 앱(게임 아님), 무료 배포 여부 결정. 무료에서 유료 앱으로 유형을 전환하는 제한이 있으므로 가격 정책을 먼저 확인하세요.
2. Store presence(스토어 등록정보) → Main store listing(기본 스토어 등록정보)을 채웁니다.
3. 이름·카테고리·연락처를 검토 후 확정. 공식 화면의 항목/메뉴 명칭은 계정 언어 및 시점에 따라 달라질 수 있습니다.

### 앱 소개 초안 (현재 실제로 구현된 기능만)
- 이름: 오늘한칸
- 짧은 소개: 오늘의 운동을 기록하고 달력의 한 칸을 채워요.
- 상세 소개:
  - 웨이트와 유산소를 날짜별로 기록하세요.
  - 운동 이름을 몰라도 기구에 적힌 이름이나 그림으로 종목을 찾을 수 있어요.
  - 오늘의 한칸 제목으로 지난 운동을 찾아 복제하고, 직전 동일 종목 기록과 나란히 확인할 수 있어요.
  - 간단한 중량·횟수·세트 입력, 주간·월간 운동량과 성장 기록으로 내 변화를 돌아보세요.
  - 회원가입 없이 휴대폰에 기록하고, 필요할 때 JSON 파일로 직접 백업할 수 있어요.
- [앱 등록 정보 공식 요구사항](https://support.google.com/googleplay/android-developer/answer/9859152)

### 그래픽 준비
- [512×512 앱 아이콘 초안](assets/google-play/icon-512.png): 기존 자체 제작 달력 바벨 로고.
- [1024×500 소개 그래픽 초안](assets/google-play/feature-graphic-1024x500.png).
- **실제 Android 화면 스크린샷 필요**: 홈 달력(일부 완료일), 종목명 검색/입력, 직전 비교, 성장 기록/운동량. 가상 기록으로 화면을 구성하고 개인정보·계정·실제 사용자 운동 기록을 노출하지 않습니다. 위젯 홍보 이미지는 실제 런처에서 검증한 후 준비하며, 개발 시안을 실기기 캡처처럼 홍보하지 않습니다.
- 최종 등록 전 이미지 크기·수량·파일 타입은 [공식 그래픽 요구사항](https://support.google.com/googleplay/android-developer/answer/9866151)을 확인합니다. 위 그래픽은 승인 전 초안입니다.

## 6. 앱 콘텐츠 및 개인정보 관련 항목

Play Console **Monitor and improve → Policy and programs → App content** 등 안내되는 항목을 작성합니다.

| 항목 | 현재 앱 기준 작성 방향 (제출 직전 재확인) |
|---|---|
| 개인정보처리방침 | [초안](google-play-privacy-draft.md) 확인. 최종 문의 이메일 및 공개 주소를 정하고 검토 후 누구나 열 수 있는 정책 페이지를 게시. 초안 그대로 제출 금지 |
| 데이터 안전성(Data safety) | 현재 리소스·코드 모두 APK 내부 포함, 앱 인터넷 권한 없음, 외부 서버/계정/광고/분석 SDK 없음. 운동 기록/사용자 등록 종목은 기기 안에서 처리. 사용자가 직접 선택한 JSON 파일 내보내기는 별도 설명. 위젯 완료 날짜 요약/주간 목표는 앱 로컬 저장소에만 보관하며 홈 화면에 운동 횟수를 표시. 앱 버전에 맞게 실제 수집/공유 여부 재확인 |
| 건강 앱 신고(Health apps) | 운동 기록 앱이므로 **Activity and Fitness** 기능 해당 여부 신고. 건강·의료 진단/처방/치료 기능은 제공하지 않음 |
| 광고 | 앱에 광고 기능 없음(기능 변경 시 다시 확인) |
| 앱 액세스 | 현재 모든 주요 기능은 로그인 없이 사용, 추가 접근 정보 없음. 실제 출시 빌드 기준 확인 |
| 대상층/콘텐츠 등급 | 본인이 대상 사용자와 내용을 실제 기준으로 선택. 등급 설문은 내용에 맞게 작성 |
| 이미지/권리 | CC0 원본 및 242개 매핑 검사 완료. [이미지 라이선스 보고서](image-license-audit.md). 최종 242개 그림의 동작/기구·표식·제3자 권리 및 안내문 육안 검수 필요; 자체 로고와 스토어 그래픽 사용 |
| 16KB 페이지 크기 | 후보 APK/AAB에 앱 자체 native .so 라이브러리가 없음을 검사. Play 업로드 시 자동 검사 및 호환 기기 테스트 결과 확인 |

공식: [데이터 안전성](https://support.google.com/googleplay/android-developer/answer/10787469) · [건강 앱 신고](https://support.google.com/googleplay/android-developer/answer/14738291) · [건강 콘텐츠 정책](https://support.google.com/googleplay/android-developer/answer/16679511) · [앱 심사 준비](https://support.google.com/googleplay/android-developer/answer/9859455).

## 7. Play 비공개 테스트 (GitHub 지인 테스트와 다름)

신규 개인 Play Console 계정은 적용되는 출시 요건을 충족해야 합니다. 2023-11-13 이후 생성된 개인 계정의 현재 요건은 **최소 12명의 테스터가 비공개 테스트에 연속 14일 이상 참여(opt-in 상태)** 해야 한다는 것입니다. GitHub APK 설치 인원/기간은 이 조건에 포함되지 않습니다. Google이 참여와 피드백, 출시 준비 답변을 심사하므로 형식적인 가입만 요구하지 않습니다.

1. Test and release → Testing → Internal testing(선택). 본인·소수 인원에게 서명된 AAB를 먼저 배포하고 설치 및 데이터 이전 확인.
2. Closed testing(비공개 테스트) → Create track → 새 출시를 생성합니다. 정식 후보 ID와 올바른 서명된 AAB를 업로드하고 버전·변경 사항 입력.
3. Testers: 이메일 목록 또는 Google 그룹을 준비. 실제로 운동 기록을 사용할 지인 최소 12명을 확보하고 Google Play의 테스트 참여 링크를 전달합니다. 여유 인원을 확보하면 중도 탈락 시 도움이 됩니다. 개인 이메일은 공개 저장소에 올리지 않습니다.
4. Release를 검토하고 테스트 출시를 시작합니다. 필요한 전제 자료가 완료되지 않으면 Console 오류를 먼저 해결합니다.
5. 각 테스터가 **공식 참여 링크**로 테스트에 참여하고 Google Play에서 설치합니다. Console에 표시되는 참여자 수와 연속 기간을 확인합니다.
6. 14일 동안 테스트 피드백(기종, 문제, 개선 의견)을 모아 기록하고 중요한 오류는 개선합니다. 참여자 수가 부족하거나 중도 탈퇴하면 요구 기간에 영향이 있을 수 있습니다.
7. 요건을 충족하면 Console Dashboard에서 **Apply for production(정식 출시 권한 신청)**을 진행하고 테스트 과정·피드백 및 개선 내용·출시 준비 관련 질문에 실제 근거로 답합니다. 승인 여부 및 필요한 추가 테스트는 Google 심사에 따릅니다.

[신규 개인 개발자 테스트 공식 요건](https://support.google.com/googleplay/android-developer/answer/14151465) · [릴리스 준비/배포 공식 안내](https://support.google.com/googleplay/android-developer/answer/9859348).

## 8. 정식 출시 승인 및 운영

- Production(프로덕션) 권한이 승인되고, 서명·앱 콘텐츠·테스트·정책 검증이 완료된 뒤 새 출시를 검토합니다. 국가/지역, 가격/공개 표시 여부를 개발자 본인이 확인합니다.
- 처음 출시하기 직전 실제 출시용 AAB로 빌드/서명/권한, Google Play [현재 대상 API 정책](https://support.google.com/googleplay/android-developer/answer/11926878?hl=ko), 페이지·이미지·연령·개인정보 정책이 최신인지 다시 확인합니다.
- 실제 Play 공개는 사용자가 승인한 후 진행합니다. 심사는 승인되지 않을 수도 있으므로 공식 Console 결과를 확인하고 요구 사항을 수정합니다.
- 이후 업데이트는 같은 패키지 ID와 정식 서명 체계를 유지하고 versionCode만 증가. 개인정보나 운동 데이터 수집 방식이 변경되면 정책/데이터 안전성 신고도 갱신합니다. 오류가 생기면 이전 기록 백업을 유지하면서 수정한 버전을 더 높은 versionCode로 배포합니다.

## 9. 내 작업 체크표

- [x] API 36·AGP·Gradle 버전 변경
- [x] 0.1.9-test APK 빌드/서명 및 자동 테스트
- [x] Android 운동 습관 위젯 구현 및 자동 테스트
- [ ] 실제 런처 2×2 크기와 갱신 검증
- [x] 0.1.9 Android Studio debug APK 및 미서명 AAB 후보 빌드·bundletool 구조 검증
- [x] 소개 문구, 그래픽, 개인정보처리방침 초안
- [ ] API 36 가상 기기 및 실제 Android 8 이상 기종에서 설치/화면/저장/백업/뒤로 가기 확인
- [ ] 최신 앱으로 지인 운동 테스트 및 피드백 검토, 최종 이미지 육안 검수
- [ ] 정식 앱 ID·출시명·공개 문의처 확정, 실제 스크린샷 및 최종 정책 공개 URL 준비
- [ ] 개인 개발자 계정 등록/본인 인증/기기 확인, 업로드 키 생성
- [ ] 서명된 정식 AAB, 스토어 정보 및 앱 콘텐츠 작성/확인
- [ ] Play Console 비공개 테스트 12명 이상·연속 14일 및 실제 피드백
- [ ] 프로덕션 권한 심사 승인, 사용자 최종 확인 후 정식 출시

[기존 출시 체크리스트](release-checklist.md) · [개발일기](development-journal.md) · [README](../README.md)
