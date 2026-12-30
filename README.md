# 일본 가기 전 10문장 (nihongo-10)

라멘집·드럭스토어·호텔에서 만나는 일본어를 읽고, 듣고, 퀴즈로 복습하는 웹 앱입니다.

## GenRank.com API 사용
서버 함수 [`api/answers.js`](api/answers.js)가 아래를 호출합니다. 출처: GenRank.com
- `GET /categories`
- `GET /categories/{key}/questions`
- `GET /questions/{slug}/results`

현재 카드의 10문장은 직접 작성한 예시이며 GenRank 데이터가 아닙니다.

## 배포 (Vercel)
1. 이 저장소를 Vercel에 가져옵니다.
2. Environment Variables에 `GENRANK_API_KEY`를 넣습니다. 키는 커밋하지 않습니다.
3. Deploy.

AI 도구(Claude)를 사용해 만들었습니다.
