// src/commands/market.js — 시세/거래소 명령어

import { lostarkPost } from '../lostark-api.js';
import {
  buildEngravis, buildEngravisForSupport, buildEgir,
  buildGemPrice, buildGemBuyPrice, buildMarket, makeMarketParam,
} from '../lostark-build.js';

// !유각/ㅇㄱ — 유각 가격
async function handleEngravis(env) {
  const body = { Sort: 'CURRENT_MIN_PRICE', CategoryCode: 40000, CharacterClass: '', ItemTier: 0, ItemGrade: '유물', ItemName: '각인', PageNo: 1, SortCondition: 'DESC' };
  const body2 = { ...body, PageNo: 2 };
  const [d1, d2] = await Promise.all([
    lostarkPost('/markets/items', body, env.LOSTARK_API_KEY),
    lostarkPost('/markets/items', body2, env.LOSTARK_API_KEY),
  ]);
  return buildEngravis(d1, d2);
}

// !서폿유각/ㅅㅍㅇㄱ — 서폿 유각 가격
async function handleSupportEngravis(env) {
  const base = { Sort: 'CURRENT_MIN_PRICE', CategoryCode: 40000, CharacterClass: '', ItemTier: 0, ItemGrade: '유물', PageNo: 0, SortCondition: 'DESC' };
  const names = ['각성', '마나의 흐름', '구슬', '전문의', '최대 마나', '중갑', '급소', '폭발'];
  const results = await Promise.all(names.map(n => lostarkPost('/markets/items', { ...base, ItemName: n }, env.LOSTARK_API_KEY)));
  return buildEngravisForSupport(results);
}

// !ㅇㄱㄹ — 성장 재료 가격
async function handleEgir(env) {
  const base = { Sort: 'CURRENT_MIN_PRICE', CategoryCode: 50000, CharacterClass: '', ItemTier: 0, ItemGrade: '', PageNo: 0, SortCondition: 'DESC' };
  const names = ['생명의 파괴석', '생명의 수호석', '루멘테르', '위대한 불씨', '위대한 바늘', '마력핵'];
  const results = await Promise.all(names.map(n => lostarkPost('/markets/items', { ...base, ItemName: n }, env.LOSTARK_API_KEY)));
  return buildEgir(results);
}

// !젬가격/ㅈㄱㄱ — 젬 가격
async function handleGemPrice(env) {
  const base = { Sort: 'CURRENT_MIN_PRICE', CategoryCode: 50000, CharacterClass: '', ItemTier: 0, ItemGrade: '', ItemName: '젬', SortCondition: 'DESC' };
  const [d1, d2] = await Promise.all([
    lostarkPost('/markets/items', { ...base, PageNo: 1 }, env.LOSTARK_API_KEY),
    lostarkPost('/markets/items', { ...base, PageNo: 2 }, env.LOSTARK_API_KEY),
  ]);
  return buildGemPrice(d1, d2);
}

// !보석가격/ㅂㅅ/ㅄ/ㅂㅅㄱㄱ/ㅄㄱㄱ — 거래소 보석 가격
async function handleGemBuyPrice(env) {
  const base = { Sort: 'CURRENT_MIN_PRICE', CategoryCode: 210000, CharacterClass: '', ItemTier: 0, ItemGrade: '', PageNo: 0, SortCondition: 'ASC' };
  const results = await Promise.all(['광휘', '성휘'].map(n => lostarkPost('/markets/items', { ...base, ItemName: n }, env.LOSTARK_API_KEY)));
  return buildGemBuyPrice(results);
}

// !가격 — 거래소 검색
async function handleMarketSearch(msg, env) {
  const parts = msg.split(' ');
  const command = parts[0];
  const searchName = parts.slice(1).join(' ').trim();
  if (!searchName) return null;
  const { categoryCode, itemGrade, characterClass, sortCondition } = makeMarketParam(command);
  const body = { Sort: 'CURRENT_MIN_PRICE', CategoryCode: categoryCode, CharacterClass: characterClass, ItemTier: 0, ItemGrade: itemGrade, ItemName: searchName, PageNo: 0, SortCondition: sortCondition };
  const data = await lostarkPost('/markets/items', body, env.LOSTARK_API_KEY);
  return buildMarket(data);
}

// 시세/거래소 명령어 디스패처
export async function handleMarket(msg, env) {
  // !유각/ㅇㄱ
  if (['!유각', '!ㅇㄱ'].includes(msg)) return await handleEngravis(env);

  // !서폿유각/ㅅㅍㅇㄱ
  if (['!서폿유각', '!ㅅㅍㅇㄱ'].includes(msg)) return await handleSupportEngravis(env);

  // !ㅇㄱㄹ
  if (msg === '!ㅇㄱㄹ') return await handleEgir(env);

  // !젬가격/ㅈㄱㄱ
  if (['!젬가격', '!ㅈㄱㄱ'].includes(msg)) return await handleGemPrice(env);

  // !보석가격/ㅂㅅ/ㅄ/ㅂㅅㄱㄱ/ㅄㄱㄱ
  if (['!보석가격', '!ㅂㅅ', '!ㅄ', '!ㅂㅅㄱㄱ', '!ㅄㄱㄱ'].includes(msg)) return await handleGemBuyPrice(env);

  // !가격 (거래소 검색) — 보석가격/젬가격/가격설명서 제외
  if (msg.startsWith('!') && msg.includes('가격') && !msg.includes('보석가격') && !msg.includes('젬가격') && !msg.includes('가격설명서')) {
    return await handleMarketSearch(msg, env);
  }

  return null;
}
