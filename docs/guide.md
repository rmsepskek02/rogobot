# 개발 가이드

## 로컬 개발 환경 설정

### 필수 도구
- Node.js
- Wrangler CLI: `npm install -g wrangler`

### 서버 로컬 실행
```bash
cd server
wrangler dev
```

### 시크릿 설정 (최초 1회)
```bash
wrangler secret put BOT_SECRET
wrangler secret put LOSTARK_API_KEY
```

---

## 배포

### 서버 배포
`main` 브랜치에 `server/` 변경을 푸시하면 GitHub Actions가 자동 배포한다.
수동 배포가 필요하면:
```bash
cd server
wrangler deploy
```

### 봇 스크립트 배포
1. `msgbot/Bots/로고봇/로고봇.js` 내용 복사
2. 메신저봇 앱에 붙여넣기 후 저장, 재컴파일

주의: 저장소 파일의 BOT_SECRET는 자리표시자다. 실제 값은 폰 스크립트에만 넣는다.

---

## 테스트

```bash
cd server
npm test
```

- Node 내장 테스트 러너 사용, 별도 설치 불필요
- `server/` 변경 푸시 시 GitHub Actions(Server Tests)에서도 자동 실행

---

## 로그 관리

- 로그 저장 위치: `log/YYYY-MM-DD hh-mm-작업명/log.md`
- 봇 런타임 로그 파일(`log.json`, `GLOBAL_LOG.json` 등)은 개인정보 포함이라 저장소에 올리지 않는다 (.gitignore 처리됨)
