// 재미/랜덤 명령어 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleFun } from '../src/commands/fun.js';

test('주사위는 1~6 결과를 반환한다', () => {
  assert.match(handleFun('!주사위'), /^주사위 결과 : [1-6]$/);
});

test('로또는 1~45 중복 없는 6개 + 보너스 1개를 반환한다', () => {
  const out = handleFun('!로또');
  const nums = out.replace('로또 결과 : ', '').split(/ \+ | /).map(Number);
  assert.equal(nums.length, 7);
  assert.equal(new Set(nums).size, 7);
  for (const n of nums) assert.ok(n >= 1 && n <= 45);
});

test('분배금 계산이 맞다', () => {
  const out = handleFun('!ㅂㅂㄱ 10000');
  // 4인 엔빵비 = 10000 * 0.95 * 0.75 = 7125
  assert.ok(out.includes('4인 엔빵비 - 7125'));
  // 8인 엔빵비 = 10000 * 0.95 * 0.875 = 8312.5 → 8312
  assert.ok(out.includes('8인 엔빵비 - 8312'));
});

test('vs는 둘 중 하나를 고른다', () => {
  assert.ok(['짜장!!', '짬뽕!!'].includes(handleFun('짜장vs짬뽕')));
});

test('확률은 0~99%를 반환한다', () => {
  assert.match(handleFun('성공확률'), /^성공확률 \d{1,2}% !!$/);
});

test('간단 응답 맵이 동작한다', () => {
  assert.equal(handleFun('아멘'), '할렐루야');
  assert.equal(handleFun('할렐루야'), '아멘');
});

test('점메추는 메뉴를 추천한다', () => {
  assert.match(handleFun('!점메추'), / 잡숴\n/);
});

test('명령어가 아니면 null을 반환한다', () => {
  assert.equal(handleFun('안녕하세요'), null);
  assert.equal(handleFun('!없는명령어'), null);
});
