# 일본 가기 전 10문장 (nihongo-10)

식당·카페·편의점·드럭스토어·호텔·전철에서 쓰는 일본어를 듣고, 크게 보여주고, 저장하고, 퀴즈로 익히는 웹 앱입니다. 'AI 실제 문장' 탭은 GenRank.com의 일본 AI 답변에서 문장을 뽑아 보여줍니다.

## GenRank.com API 사용
[`genrank-fetch.mjs`](genrank-fetch.mjs)가 배포 때 아래 API를 호출합니다. 출처: GenRank.com
- `GET /categories`
- `GET /categories/{key}/questions`
- `GET /questions/{slug}/results`

회화 탭의 문장은 직접 작성한 예시이며 GenRank 데이터가 아닙니다.

## 배포 (GitHub Pages)
1. Settings → Secrets and variables → Actions에 `GENRANK_API_KEY`를 추가합니다.
2. Settings → Pages → Source를 **GitHub Actions**로 바꿉니다.
3. Actions → Deploy Pages → Run workflow.

AI 도구(Claude)를 사용해 만들었습니다.
