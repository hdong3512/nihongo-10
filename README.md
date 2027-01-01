# 이쿠조! 여행 일본어 (nihongo-10)

<img src="icons/icon-192.png" width="96" alt="이쿠조! 아이콘">

이쿠조(行くぞ)는 "가자!"라는 뜻입니다.

여행 회화부터 일본어 단어·예문 약 1만 2천 개를 익히는 웹·안드로이드 앱입니다.

- 목표 레벨(여행·초급·예문·중급·고급)과 기간 → 하루 분량 → 카드 3회 → 퀴즈 → 1·3·7·14·30·60일 간격 복습
- 학습 달력, 학습 현황, 북마크, 단어장, 검색
- 주변 가게 지도, AI 추천

화면·설정·학습 코드는 같은 제작자의 앱 Le Mot(github.com/ra4vie/lemot)을 바탕으로 했습니다.

## GenRank.com API를 어디에 쓰나
[`genrank-fetch.mjs`](genrank-fetch.mjs)가 배포 때 `GET /categories`, `GET /categories/{key}/questions`, `GET /questions/{slug}/results`를 호출해 `data/answers.json`을 만듭니다.

| 화면 | 쓰는 데이터 |
| --- | --- |
| AI 추천 | AI가 말한 상황에 맞는 말하기 표현, 추천한 곳으로 묻는 문장, 답변에 자주 나온 단어 학습 |
| 지도 | AI 답변에 이름이 나온 가게에 ★ |

단어·예문·회화·퀴즈·복습·음성에는 쓰지 않습니다. 출처: GenRank.com

## 데이터와 라이선스
- 단어: 국립국어원 [한국어기초사전](https://krdict.korean.go.kr) (CC BY-SA 2.0 KR). `data/words.json`의 단어 부분은 같은 조건으로 배포합니다.
- 예문: [TUFS Asian Language Parallel Corpus](https://github.com/matbahasa/TALPCo) (CC BY 4.0)
- 데이터 만들기: `tools/build-data.py`, `tools/build-data.mjs`
- 한글 발음: kuromoji (Apache-2.0). AI 문장 해석: 직접 번역 또는 M2M100 (MIT)
- 도보 길찾기: OSRM, routing.openstreetmap.de (FOSSGIS)
- 지도: OpenFreeMap, © OpenStreetMap 기여자, Leaflet (BSD-2), MapLibre GL (BSD-3)
- 음성: 브라우저 음성, 안드로이드는 @capacitor-community/text-to-speech (MIT)

## 배포 (GitHub Pages)
1. Settings → Secrets and variables → Actions에 `GENRANK_API_KEY`를 추가합니다.
2. Settings → Pages → Source를 **GitHub Actions**로 바꿉니다.
3. push하면 사이트와 APK·AAB(`builds` 브랜치)가 만들어집니다.

AI 도구(Claude)를 사용해 만들었습니다.
