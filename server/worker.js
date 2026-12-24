// worker.js — 클라우드플레어 Worker 진입점
// KV 바인딩: KVKV
// 시크릿:    BOT_SECRET, BOT_SECRET_NEW(교체 기간 임시), LOSTARK_API_KEY
// 환경변수:  WORKER_BASE

import { saveSession } from './src/kakao.js';
import { processMessage } from './src/commands/index.js';
import { rawPlain, rawHtml, rawImage, rawJson, getKey } from './src/response.js';

// BOT_SECRET 교체 기간에는 새 시크릿(BOT_SECRET_NEW)도 함께 허용한다.
// 폰 스크립트 교체가 끝나면 BOT_SECRET_NEW를 지우고 이 분기도 제거할 것.
function isAuthorized(request, env) {
  const secret = request.headers.get('X-Bot-Secret');
  return secret !== null && (secret === env.BOT_SECRET || (env.BOT_SECRET_NEW && secret === env.BOT_SECRET_NEW));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    try {
      // ── 기존: 이미지 저장 ──
      if (pathname === '/s') {
        if (!isAuthorized(request, env)) {
          return rawJson({ error: 'Unauthorized' }, 401);
        }
        const body = await request.json();
        // 고정 키 지정 시 만료 없이 저장 (클골 표 등)
        if (body.key && /^[A-Za-z0-9]{6,16}$/.test(body.key)) {
          await env.KVKV.put(body.key, body.image);
          return rawPlain(body.key);
        }
        let key = getKey();
        while (null != await env.KVKV.get(key)) key = getKey();
        await env.KVKV.put(key, body.image, { expirationTtl: 3600 });
        return rawPlain(key);
      }

      // ── 기존: 이미지 조회 ──
      if (pathname.startsWith('/g/')) {
        const query = pathname.split('/')[2];
        if (!/^[A-Za-z0-9]{6,16}$/.test(query)) return new Response('Not Found', { status: 404 });
        let image = await env.KVKV.get(query);
        if (!image) return new Response('Not Found', { status: 404 });
        image = Uint8Array.from(atob(image), c => c.charCodeAt(0));
        return rawImage(image);
      }

      // ── 기존: OG 래퍼 ──
      if (pathname.startsWith('/e/')) {
        const query = pathname.split('/')[2];
        if (!/^[A-Za-z0-9]{6,16}$/.test(query)) return new Response('Not Found', { status: 404 });
        const url = `${env.WORKER_BASE}/g/${query}`;
        return rawHtml(`<html><head><meta property="og:image" content="${url}"><title>사진</title></head><body><img src="${url}" alt="img"/></body></html>`);
      }

      // ── 카카오 세션 업로드 (모바일 로고봇에서 호출) ──
      if (pathname === '/session' && request.method === 'POST') {
        if (!isAuthorized(request, env)) {
          return rawJson({ error: 'Unauthorized' }, 401);
        }
        const { cookies } = await request.json();
        if (!cookies || typeof cookies !== 'object') {
          return rawJson({ error: 'cookies 필드가 필요합니다' }, 400);
        }
        await saveSession(env.KVKV, cookies);
        return rawJson({ ok: true });
      }

      // ── 봇 처리 ──
      if (pathname === '/bot' && request.method === 'POST') {
        if (!isAuthorized(request, env)) {
          return rawJson({ error: 'Unauthorized' }, 401);
        }

        const { room, msg, sender, isGroupChat } = await request.json();
        const result = await processMessage(room, msg, sender, isGroupChat, env);
        if (result && typeof result === 'object' && result.__kakaolink) {
          return rawJson({ reply: null, kakaolink: result.__kakaolink });
        }
        return rawJson({ reply: result });
      }

    } catch (e) {
      console.error(e);
      if (pathname === '/bot') {
        return rawJson({ reply: '삐빅! 서버 에러: ' + String(e) }, 500);
      }
      return new Response(String(e), { status: 500 });
    }

    return new Response('Not Found', { status: 404 });
  },
};
