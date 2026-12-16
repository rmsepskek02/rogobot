// 정보성 명령어 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleInfo } from '../src/commands/info.js';

const env = { WORKER_BASE: 'https://example.workers.dev' };

test('클골은 이미지 URL을 반환한다', () => {
  assert.equal(handleInfo('!클골', env), 'https://example.workers.dev/e/CLEARGOLD');
  assert.equal(handleInfo('!ㅋㄱ', env), 'https://example.workers.dev/e/CLEARGOLD');
});

test('연마는 이미지 URL을 반환한다', () => {
  assert.equal(handleInfo('!연마', env), 'https://example.workers.dev/e/POLISHINGACCESSORIES');
});

test('즐/로펙은 캐릭터 검색 URL을 반환한다', () => {
  assert.equal(handleInfo('!즐 홍길동', env), 'https://zloa.net/char/' + encodeURIComponent('홍길동'));
  assert.equal(handleInfo('!로펙 홍길동', env), 'https://lopec.kr/character/specPoint/' + encodeURIComponent('홍길동'));
  assert.equal(handleInfo('!즐', env), 'https://zloa.net/');
});

test('명령어 목록을 반환한다', () => {
  const out = handleInfo('!명령어', env);
  assert.ok(out.includes('!정보'));
  assert.ok(out.includes('!클골'));
});

test('공홈 링크를 반환한다', () => {
  assert.equal(handleInfo('!공홈', env), 'https://lostark.game.onstove.com/Main');
});

test('명령어가 아니면 null을 반환한다', () => {
  assert.equal(handleInfo('그냥 대화', env), null);
});
