# 운동 이미지 라이선스 점검 (2026-12-24)

## 범위 및 결과
Android 0.1.0-test / 웹 v13.1의 `dist/catalog.js`, `dist/assets/exercises/credits.json`, `LICENSE-CC0.txt`, 17개 WebP 이미지 묶음(아틀라스)과 원본 소스 고정 커밋을 대조했다.

- [x] 카탈로그 242종목 ID 및 출처 242건 일치, 누락·중복·범위 초과 0건, 242개 고유 이미지 좌표.
- [x] 원본 공개 저장소의 `exercises.json`에 기록된 실제 이미지 경로와 출처 이미지 242건 일치.
- [x] 원본 직접 연결 235건, 원본에서 선언한 이미지 변형 5건, 참고 설명 2건. 변형·참고는 설명 포함. 이미지 묶음 17개.
- [x] 원본 CC0 라이선스 텍스트와 앱에 포함된 `LICENSE-CC0.txt` 내용 동일.
- [x] APK에는 WebP 묶음 17개, 라이선스 및 출처 파일(총 19개) 원본과 byte-for-byte 일치하여 포함.
- [x] 원본 LICENSE는 CC0 1.0 Universal. 제공된 저작권 범위에서 상업적 이용·복제·변형·재배포 가능. CC0는 출처 표기의 의무는 아니지만 현재 앱에 출처 및 라이선스 원문을 유지한다.

## 출처
- [Open Exercise Illustrations 원본 고정 커밋](https://github.com/hitmanrepo/open-exercise-illustrations/tree/2786aefa4b36a08faeca8114e0d1eb0af3ef6732)
- [원본 LICENSE](https://github.com/hitmanrepo/open-exercise-illustrations/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/LICENSE)
- [원본 README 및 이미지 생성·검수 제한](https://github.com/hitmanrepo/open-exercise-illustrations/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/README.md)
- [CC0 공식 설명](https://creativecommons.org/publicdomain/zero/1.0/)
- [Google Play 지적재산권 정책](https://support.google.com/googleplay/android-developer/answer/9888072?hl=ko)

## 판단 및 정식 출시 전 남은 검사
현재 공개 라이선스 문서 및 파일 출처에 따른 상업적 배포 가능 여부는 확인했다. 단 라이선스는 원저작권자가 가진 권리 범위에 한정하고 제3자 상표권, 초상권, 특허권 등을 별도 보증하지 않으며, 법적 무위험 또는 Google Play의 승인도 보장하지 않는다. AI 생성 이미지로 원본이 코치/의료 전문가에 의해 검수되지 않아 동작·그립·기구 구조 오류 가능성이 있다. 242개 전수의 개별 이미지 시각 검수(제3자 로고·표식·자세 정확성)는 정식 출시 전 별도 진행한다. 현재처럼 운동 **동작을 구별하기 위한 이미지이며 자세 교육용이 아님**을 명시하고 권리 증빙과 출처 파일을 보존한다.

## 2026-12-28 | 자체 UI 벡터
- 달력 바벨 앱 아이콘: dist/assets/oneul-hankan-icon.svg, Android drawable/ic_launcher.xml. 동일한 단순 선·도형 path를 독자 제작해 웹 헤더와 Android 런처에 사용한다.
- 종목 추가 버튼: dist/index.html 안에 자체 돋보기·운동 동작 SVG. Windows/마이크로소프트 이미지와 참고 이미지 파일의 픽셀·경로를 사용하지 않았다.
- 기존 CC0 운동 그림 242종목 및 라이선스는 변경하지 않는다. 정식 출시 전 최종 권리 및 운동 자세 검수는 별도 진행한다.
