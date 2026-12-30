# 일본 가기 전 10문장 (nihongo-10)

여행 날짜에 맞춰 하루 분량을 정하고 일본어 120문장을 익히는 웹 앱입니다.

- 카드 3회(모름·헷갈림·알아요) → 4지선다 퀴즈 → 1·3·7·14·30·60일 간격 복습
- 학습 달력, 학습 현황, 저장, 검색, 크게 보여주기
- 주변 가게 지도: GenRank.com의 AI 답변에 이름이 나온 곳은 ★
- AI 문장: GenRank.com의 일본 AI 답변에서 뽑은 문장

학습 구조는 같은 제작자의 앱 Le Mot(github.com/ra4vie/lemot)을 바탕으로 했습니다.
한글 발음: kuromoji(Apache-2.0). AI 문장 해석: M2M100(MIT) 기계 번역.
지도: © OpenStreetMap 기여자(Overpass API), Leaflet 1.9.4(BSD-2-Clause).

## GenRank.com API 사용
[`genrank-fetch.mjs`](genrank-fetch.mjs)가 배포 때 아래 API를 호출합니다. 출처: GenRank.com
- `GET /categories`
- `GET /categories/{key}/questions`
- `GET /questions/{slug}/results`

회화와 학습 카드의 문장은 직접 작성한 예시이며 GenRank 데이터가 아닙니다.

## 배포 (GitHub Pages)
1. Settings → Secrets and variables → Actions에 `GENRANK_API_KEY`를 추가합니다.
2. Settings → Pages → Source를 **GitHub Actions**로 바꿉니다.
3. Actions → Deploy Pages → Run workflow.

AI 도구(Claude)를 사용해 만들었습니다.
