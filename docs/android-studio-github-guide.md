# 오늘한칸 GitHub ZIP → Android Studio 실행 가이드 (Windows 개발자용)

**대상:** GitHub에서 소스를 다운로드해 Android Studio로 직접 빌드하고 실행하려는 사람. 이 방법은 APK 파일을 미리 받을 필요가 없으며, Git을 설치하지 않아도 됩니다.

현재 프로젝트: Android 0.1.9-test / 웹 v13.1 / Android SDK 36 / AGP 8.10.1 / Gradle 8.11.1. 최초 빌드는 인터넷 연결이 필요합니다. Android Studio 버전에 따라 메뉴 이름과 위치가 조금 다를 수 있습니다.

**휴대폰에 전달받은 APK만 설치하려면** [APK 설치 가이드](android-apk-install-guide.md)를 참고하세요.

## 1. GitHub에서 ZIP 다운로드 및 압축 풀기

1. [오늘한칸 GitHub 저장소](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan)를 브라우저에서 엽니다.
2. 브랜치가 `main`인지 확인합니다. 초록색 **Code → Download ZIP**을 누릅니다.
3. 다운로드한 ZIP을 Windows 탐색기에서 우클릭하여 **압축 풀기(Extract All)** 합니다. 압축 파일 안에서 직접 열지 않습니다.
4. 아래와 같이 `android`와 `dist`가 **같은 상위 폴더**에 있는지 확인합니다. 폴더 이름 뒤에 `-main`이 붙을 수 있습니다.

```text
Health-Diary-Todays-Entry-oneul-hankan-main/
├── android/               ← Android Studio에서 열 폴더
│   ├── settings.gradle
│   ├── build.gradle
│   ├── build-versions.properties
│   ├── gradlew.bat
│   ├── gradle/
│   └── app/
├── dist/                  ← 이동하거나 삭제하지 않기
│   ├── index.html
│   ├── app.js
│   ├── app.css
│   └── assets/
├── docs/
└── README.md
```

별도로 제공된 Studio ZIP을 사용한다면 상위 폴더 이름이 `oneul-hankan-studio`일 뿐, 같은 구조입니다.

## 2. Android Studio에서 기존 프로젝트 열기

1. Android Studio를 시작합니다. 처음 화면에서는 **Open**, 다른 프로젝트가 이미 열려 있으면 **File → Open**을 선택합니다.
2. 위 구조에서 **android 폴더 자체**(`settings.gradle`이 있는 곳)를 선택하고 OK/Open 합니다. 저장소 전체 폴더나 `app`, `dist` 폴더를 선택하지 않습니다. **New Project**도 누르지 않습니다.
3. 신뢰 여부를 묻는다면 본인의 저장소인지 확인하고 **Trust Project**를 선택합니다.
4. 첫 Gradle Sync(프로젝트 준비 및 의존성 다운로드)가 끝날 때까지 기다립니다. 상단에 초록색 Run 버튼과 실행 구성 `app`이 보이는지 확인합니다. 아직 보이지 않으면 3단계로 진행합니다.

## 3. SDK 및 Gradle 확인 (처음 한 번)

API 36과 Build-Tools 36.0.0이 이미 설치되어 있고 Gradle Sync가 성공했다면 건너뛰어도 됩니다. AGP 8.10 호환 Android Studio를 사용하세요.

- **Tools → SDK Manager** (또는 설정 검색에서 SDK Manager): SDK Platforms에서 **Android 16.0 / API Level 36**를 설치합니다.
- SDK Tools 탭에서 **Show Package Details**를 켜고 **Android SDK Build-Tools 36.0.0**, **Android SDK Platform-Tools**를 선택합니다. 가상 기기를 사용할 때는 **Android Emulator**도 설치합니다. Apply/OK 후 필요한 SDK 라이선스를 확인합니다.
- **File → Settings → Build, Execution, Deployment → Build Tools → Gradle**에서 Gradle JDK를 **JDK 17**로 설정합니다. 목록에 없으면 Download JDK로 17을 설치하거나 지원되는 내장 JDK를 사용합니다. 프로젝트에 이미 Gradle Wrapper가 있어 Gradle 8.11.1를 별도 설치할 필요가 없습니다.
- **File → Sync Project with Gradle Files**를 실행합니다. 메뉴가 보이지 않으면 Shift를 두 번 눌러 해당 동작을 검색합니다.
- 이 저장소는 AGP 8.10.1 / Gradle 8.11.1로 이미 업그레이드했습니다. 임의로 이전 버전으로 변경하지 않습니다.

## 4. PC 가상 휴대폰(에뮬레이터)에서 실행

실제 휴대폰 없이 PC에서 먼저 확인하려면 이 방법을 선택합니다.

1. **View → Tool Windows → Device Manager**를 엽니다 (일부 버전에서는 Tools → Device Manager).
2. **+ → Create Virtual Device** 또는 **Create Device**를 선택합니다.
3. Phone에서 Pixel 등 일반적인 휴대폰 모델을 선택하고 Next.
4. 시스템 이미지에서 **API 36**를 선택합니다. 필요하면 Download를 눌러 다운로드하고 Finish 합니다. 기존 API 26 이상 가상 기기가 있으면 사용할 수도 있습니다.
5. Device Manager에서 생성한 기기의 ▶를 눌러 부팅을 기다립니다.
6. Android Studio 상단 실행 구성에서 **app**, 기기 목록에서 방금 생성한 가상 기기를 선택한 뒤 **Run ▶**을 누릅니다.
7. 가상 휴대폰에 **오늘한칸 개발**이 열리고 빈 달력이 보이면 정상 실행입니다.

## 5. 실제 Android 휴대폰에서 실행 (4단계 대신 선택 가능)

1. 휴대폰의 **설정 → 휴대전화 정보**에서 빌드 번호(삼성 등은 소프트웨어 정보 안에 있음)를 여러 번 눌러 개발자 옵션을 활성화합니다.
2. 개발자 옵션에서 **USB 디버깅**을 켭니다. 본인 PC 및 데이터 전송이 가능한 USB 케이블로 연결합니다.
3. 휴대폰에서 USB 디버깅 허용 창이 뜨면 본인의 PC인지 확인하고 허용합니다.
4. Android Studio 상단 기기 목록에서 연결된 휴대폰과 실행 구성 **app**을 선택하고 **Run ▶**을 누릅니다.
5. 휴대폰에 **오늘한칸 개발**이 설치·실행됩니다. 디버깅 후 필요 없다면 USB 디버깅을 끕니다.

최초 `오늘한칸` APK, 최신 `오늘한칸 테스트` APK 및 Studio의 `오늘한칸 개발`은 서로 다른 앱 ID이므로 함께 설치할 수 있습니다. 기록도 각 앱에 별도로 저장되고 자동 동기화되지 않습니다.

## 6. APK 파일을 직접 빌드하는 방법 (선택)

UI 실행만 할 때는 필요하지 않습니다. Android Studio Terminal을 열고 현재 위치에 `gradlew.bat`가 있는지 확인한 후 Windows PowerShell에서 실행합니다.

```powershell
.\gradlew.bat :app:assembleDebug
```

저장소 최상위 폴더에서 터미널을 시작한 경우에만 먼저 `cd android`를 입력합니다. SDK/JDK가 정상 설정되어 있어야 합니다.

성공하면 `android/app/build/outputs/apk/debug/app-debug.apk`가 생성됩니다. 이 APK는 개발용이며 최신 전달용 테스트 APK나 Google Play 출시용 AAB와 다릅니다. Android Studio Run으로 이미 설치했다면 다시 받을 필요가 없습니다.

### 보통 APK는 어떻게 만들어지는가? (필사 포인트)

1. **소스 작성**: Java/Kotlin 네이티브 코드와 화면, 리소스를 준비한다. 오늘한칸은 웹 화면·운동 사전도 앱에 포함한다.
2. **빌드(Gradle)**: Java/Kotlin을 컴파일하여 DEX 형태로 변환하고, Android 리소스·Manifest·웹 자산을 묶는다. `assembleDebug`는 개발용 APK를 만든다.
3. **서명**: Android Studio 개발 빌드는 자동 개발용 서명을 사용하고, 테스트 배포·정식 배포는 별도 키로 서명한다. Android는 설치·업데이트 시 서명을 검증한다.
4. **검증·설치**: APK 서명과 버전, 파일 무결성 검사 후 Android 휴대폰에서 실제 실행한다. Google Play 출시용으로는 일반적으로 서명된 AAB를 제출한다.
5. **배포**: 소스는 main 브랜치, 설치 파일은 [GitHub Releases](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan/releases) 및 [테스트 APK 다운로드](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan/releases/download/v0.1.9-test/oneul-hankan-0.1.9-test.apk)로 안내한다.

이번 배포용 APK는 `android/scripts/build-test-apk.sh`가 Android SDK 도구(aapt2, D8, zipalign, apksigner)를 사용하여 직접 빌드하고 테스트 전용 키로 서명했다. 서명 키/비밀번호는 공개 Git에 올리지 않는다. Studio의 개발 APK와 별도 패키지 ID를 사용한다. APK를 갱신할 때는 같은 테스트 ID·서명, 더 높은 versionCode를 유지해야 실제 데이터에 안전한 업데이트가 가능하다.

[Android 공식 앱 서명 설명](https://developer.android.com/studio/publish/app-signing)

## 7. 막힌 경우 확인할 곳

| 증상 | 우선 확인 |
| --- | --- |
| app 실행 구성 없음 / Run 비활성 | `settings.gradle`이 있는 android 폴더를 제대로 열었는지, Gradle Sync가 끝났는지 확인 |
| SDK location not found / API 36 없음 | SDK Manager에서 SDK 위치와 API 36, Build-Tools 36.0.0 확인 |
| Android Gradle plugin requires Java 17 | Gradle JDK를 JDK 17로 변경하고 다시 Sync |
| 디렉터리 ../dist 누락 또는 app.js 읽기 오류 | ZIP 전체를 압축 해제하고 android 옆에 dist가 그대로 존재하는지 확인 |
| No Devices / 기기 없음 | Device Manager에서 기기를 생성·부팅하거나 USB 디버깅을 허용한 휴대폰 연결 |
| 에뮬레이터가 실행되지 않음 | Device Manager의 Windows Hypervisor Platform 경고를 확인하고 가상화 설정 및 Android Emulator 설치 상태를 점검하거나 실제 휴대폰으로 테스트 |
| Gradle 다운로드 또는 동기화 실패 | 인터넷과 첫 오류 문구를 확인. 다른 버전으로 임의 변경하기 전에 Build 창의 오류를 확인 |
| 앱이 실행되지만 빈 흰 화면 / 종료됨 | Android Studio Logcat과 실제 기종·Android 버전, 오류 문구를 기록해 개발자에게 전달 |

Build 창은 **View → Tool Windows → Build**, Logcat은 **View → Tool Windows → Logcat**에서 확인합니다. 화면 및 오류를 전달할 때는 개인 정보와 경로에 포함된 사용자 이름을 가립니다.

## 8. 다음 단계: 기능 테스트

- 빈 달력 → 운동 작성 → 종목명 검색/그림 → 중량·횟수·세트 저장 → 달력 다시 확인.
- 앱 종료·재실행 후 저장 확인, 오늘의 한칸 제목 검색으로 이전 운동 불러오기, 유산소 평균속도, 성장 기록, 주간·월간 통계, 부위 필터.
- JSON 백업과 복원(복원 전 현재 기록 백업), 오프라인 실행, 휴대폰 키보드 및 뒤로 가기.
- [공통 테스트 체크리스트와 피드백 양식](android-test-guide.md#c-지인에게-테스트를-요청할-내용).

API 36 Gradle debug APK 및 미서명 AAB 빌드, 패키지 자산 자동 검증은 완료했습니다. 정식 Play 출시 준비는 [상세 Google Play 출시 가이드](google-play-release-guide.md)를 참고하세요. 실제 Windows Android Studio 화면과 개인 휴대폰/에뮬레이터 실행은 사용자 환경에서 확인해야 합니다. 앱 데이터는 GitHub에 자동으로 올라가지 않습니다. ZIP은 소스 스냅샷이므로 이후 새 코드가 필요하면 최신 ZIP을 다시 받아 별도 폴더에 풉니다. 기존 수정 파일과 운동 기록은 먼저 백업하세요.

## 9. 기존 프로젝트에 최신 UI 반영 (2026-12-27)

API 36 대응 버전은 Gradle/SDK/Java/Manifest도 변경되었으므로 아래처럼 최신 ZIP 전체의 android 폴더를 새로 열고 API 36 도구를 확인합니다. 기존 가상 기기 Galaxy S25 API 36은 재사용할 수 있습니다.

1. GitHub에서 [최신 ZIP](https://github.com/ksw7564/Health-Diary-Todays-Entry-oneul-hankan/archive/refs/heads/main.zip)을 다운로드하여 별도 폴더에 풉니다.
2. 기존 수정한 파일과 운동 기록을 백업합니다.
3. **API 36 대응:** 새 ZIP의 `android/` 전체를 Android Studio에서 엽니다. `dist/`만 복사하면 SDK·Gradle·앱 버전 변경이 적용되지 않습니다. 이미 수정한 로컬 파일은 보존하고 필요한 변경만 이관합니다.
4. 기존 Android Studio에서 Run ▶ 을 누릅니다. Gradle이 공통 웹 자산을 다시 패키징합니다.
5. 오늘 또는 과거 날짜를 직접 선택하면 기존 일지가 수정 화면으로 열리는지 확인합니다. 기록이 없는 날짜는 신규/예정 화면으로 열립니다. 같은 날짜 일지를 저장한 뒤 다시 선택하여 종목을 추가해도 한 건으로 유지되는지 확인합니다. 입력을 닫거나 저장하면 달력으로 돌아옵니다. 달력 아래 별도 상세 창은 없습니다. 기존 완료 운동의 삭제·수정은 입력창 안에 있습니다. 이전 운동 복제는 신규 입력창의 오늘의 한칸 제목 검색으로 합니다. 당일 예정 운동도 입력창의 운동 시작으로 완료 전환합니다. 첫 화면에는 두 바로가기 및 반복 대제목 없이 달력이 바로 표시되고 완료·예정 범례가 잘리지 않는지 확인합니다. 12월 28일 최신 소스에서 별도 지난 운동 불러오기·종목별 그림 선택 버튼은 없으며 제목 추천과 하단 종목 추가의 이름 검색·그림 선택을 사용합니다. 각 종목명은 중량/횟수/세트 위, 성장 기록과 삭제는 이름 오른쪽에 있습니다. 새 달력 바벨 아이콘은 웹 로고와 Android 런처에서 동일한 도형을 사용합니다. 종목 삭제는 ×, 세트 복사 버튼 없이 + 다른 세트와 세트 나누기를 사용합니다. 세트 개수는 숫자 칸에서 직접 변경하고, 복제 원본과 직전 값이 동일하면 날짜와 수치를 한 번만 표시합니다. 종목명은 띄어쓰기 단위로 표시하고 길이에 따라 칸 높이가 자동 조절됩니다. 이름을 추가·검색·수정해도 실제 저장 문자열에는 줄바꿈을 강제 삽입하지 않습니다.

최초 전달받은 APK(0.1.0-test)는 자동 갱신되지 않습니다. 최신 0.1.9-test 배포 APK와 Studio 개발 앱은 모두 별도 앱입니다. [설치 설명서](android-apk-install-guide.md)를 참고하세요.

## 공식 참고 자료

- [Android Studio 앱 빌드 및 실행](https://developer.android.com/studio/run)
- [가상 기기 관리](https://developer.android.com/studio/run/managing-avds)
- [SDK Manager 및 SDK 도구](https://developer.android.com/studio/intro/update)
- [Gradle JDK 설정](https://developer.android.com/build/jdks?hl=ko)
- [실제 기기에서 앱 실행](https://developer.android.com/studio/run/device)

## Android 운동 습관 위젯
최신 ZIP 전체를 받아 Run한 뒤 가상 기기의 홈 화면에서 위젯 메뉴를 엽니다. 목표는 설정·백업 → 위젯 운동 목표. [위젯 사용·검증 가이드](android-habit-widget-guide.md).
