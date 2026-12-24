// src/commands/lostark.js — 캐릭터 조회 및 로아 콘텐츠 명령어

import { lostarkGet, lostarkPost, getCharacterImage } from '../lostark-api.js';
import {
  buildCharacterInfo,
  buildCharacters, buildGems, buildSkills, buildEquipment,
  buildAccessories, buildEngravings, buildArkPassive, buildArkGrid,
  buildCollectibles, buildParadisePower, buildIsland,
} from '../lostark-build.js';

// !정보 캐릭터이름 — 캐릭터 전체 정보 (카카오링크)
async function handleCharacterInfo(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}`, env.LOSTARK_API_KEY);
  if (!data) return '캐릭터를 찾을 수 없습니다.';
  if (!data['ArmoryProfile']) return `${name} 캐릭터를 찾을 수 없습니다.`;
  return await buildCharacterInfo(data);
}

// !배럭/부캐 캐릭터이름 — 원정대 목록 + 주급 계산
async function handleBarrak(name, env) {
  const data = await lostarkGet(`/characters/${encodeURIComponent(name)}/siblings`, env.LOSTARK_API_KEY);
  if (!data) return '캐릭터를 찾을 수 없습니다.';
  return buildCharacters(data);
}

// !보석 캐릭터이름 — 보석 정보
async function handleGems(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}/gems`, env.LOSTARK_API_KEY);
  if (!data) return '쌀';
  return buildGems(data);
}

// !스킬 캐릭터이름 — 스킬 정보
async function handleSkills(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}/combat-skills`, env.LOSTARK_API_KEY);
  if (!data) return '평타맨';
  return buildSkills(data);
}

// !장비 캐릭터이름 — 장비 정보
async function handleEquipment(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}`, env.LOSTARK_API_KEY);
  if (!data) return '알몸';
  return buildEquipment(data);
}

// !악세 캐릭터이름 — 악세 정보
async function handleAccessories(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}`, env.LOSTARK_API_KEY);
  if (!data) return '그지';
  return buildAccessories(data);
}

// !각인 캐릭터이름 — 각인 정보
async function handleEngravings(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}`, env.LOSTARK_API_KEY);
  if (!data) return '응애';
  return buildEngravings(data);
}

// !앜패/ㅇㅍ 캐릭터이름 — 아크패시브 정보
async function handleArkPassive(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}`, env.LOSTARK_API_KEY);
  if (!data) return '3티어!!';
  return buildArkPassive(data);
}

// !아크/ㅇㅋ 캐릭터이름 — 아크그리드 정보
async function handleArkGrid(name, env) {
  const data = await lostarkGet(`/armories/characters/${encodeURIComponent(name)}`, env.LOSTARK_API_KEY);
  if (!data) return '조빱!!!';
  return buildArkGrid(data);
}

// !내실 캐릭터이름 — 수집품/성향/스포
async function handleCollectibles(name, env) {
  const enc = encodeURIComponent(name);
  const [profileData, collectiblesData] = await Promise.all([
    lostarkGet(`/armories/characters/${enc}/profiles`, env.LOSTARK_API_KEY),
    lostarkGet(`/armories/characters/${enc}/collectibles`, env.LOSTARK_API_KEY),
  ]);
  if (!profileData || !collectiblesData) return '응애';
  return buildCollectibles(profileData, collectiblesData);
}

// !낙원력/낙원/ㄴㅇㄹ/ㄴㅇ 캐릭터이름 — 원정대 낙원력
async function handleParadisePower(name, env) {
  const siblings = await lostarkGet(`/characters/${encodeURIComponent(name)}/siblings`, env.LOSTARK_API_KEY);
  if (!siblings) return '캐릭터를 찾을 수 없습니다.';

  // 메인 캐릭터 서버 확인
  const mainChar = siblings.find(c => c.CharacterName === name);
  const mainServer = mainChar
    ? mainChar.ServerName
    : siblings.sort((a, b) => parseFloat(b.ItemAvgLevel.replace(/,/g, '')) - parseFloat(a.ItemAvgLevel.replace(/,/g, '')))[0].ServerName;

  // 같은 서버 캐릭터 레벨 내림차순
  const sameServer = siblings
    .filter(c => c.ServerName === mainServer)
    .sort((a, b) => parseFloat(b.ItemAvgLevel.replace(/,/g, '')) - parseFloat(a.ItemAvgLevel.replace(/,/g, '')));

  // 메인 먼저, 나머지 순서로 병렬 fetch
  const names = [name, ...sameServer.filter(c => c.CharacterName !== name).map(c => c.CharacterName)];
  const results = await Promise.all(
    names.map(n => lostarkGet(`/armories/characters/${encodeURIComponent(n)}`, env.LOSTARK_API_KEY))
  );
  const charEquipMap = Object.fromEntries(names.map((n, i) => [n, results[i]]));
  return buildParadisePower(charEquipMap, name);
}

// !섬/ㅅ/ㅆ — 쌀 섬 일정
async function handleIsland(env) {
  const data = await lostarkGet('/gamecontents/calendar', env.LOSTARK_API_KEY);
  if (!data) return '없음';
  return buildIsland(data);
}

// !아바타 캐릭터이름 — 아바타 이미지 (WORKER_BASE 환경변수 사용)
async function handleAvatar(name, env) {
  const imgUrl = await getCharacterImage(name);
  if (!imgUrl) return '캐릭터를 찾을 수 없습니다.';
  const imgRes = await fetch(imgUrl);
  if (!imgRes.ok) return '이미지를 불러올 수 없습니다.';
  const buf = await imgRes.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary);
  const uploadRes = await fetch(`${env.WORKER_BASE}/s`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'text/plain', 'X-Bot-Secret': env.BOT_SECRET },
    body: JSON.stringify({ image: b64, title: name }),
  });
  if (!uploadRes.ok) return '업로드 실패';
  return `${env.WORKER_BASE}/e/${await uploadRes.text()}`;
}


// !구조진단 캐릭터이름 — 임시: 2부 업데이트 후 API 응답 구조 확인용 (설계 끝나면 제거)
async function handleStructureDiag(name, env) {
  const enc = encodeURIComponent(name);
  const H = { accept: 'application/json', authorization: 'bearer ' + env.LOSTARK_API_KEY };
  const B = 'https://developer-lostark.game.onstove.com';
  async function probe(path, opts) {
    try {
      const r = await fetch(B + path, { headers: H, ...(opts || {}) });
      const tx = await r.text();
      let j = null; try { j = JSON.parse(tx); } catch {}
      return { status: r.status, json: j, head: tx.slice(0, 120).replace(/\s+/g, ' ') };
    } catch (e) { return { status: 0, json: null, head: String(e).slice(0, 120) }; }
  }
  const strip = s => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  const out = [];
  const main = await probe(`/armories/characters/${enc}`);
  out.push(`[armories] ${main.status} keys=${main.json ? Object.keys(main.json).join(',') : main.head}`);
  const d = main.json || {};
  const prof = d.ArmoryProfile || {};
  out.push(`[profile] keys=${Object.keys(prof).join(',')}`);
  out.push(`[stats] ${(prof.Stats || []).map(s => s.Type + '=' + s.Value).join(' ')}`);
  out.push(`[combatPower] ${prof.CombatPower} itemLv=${prof.ItemAvgLevel}`);
  for (const eq of (d.ArmoryEquipment || [])) {
    let tips = [];
    try { tips = Object.values(JSON.parse(eq.Tooltip)).map(x => x.type + ':' + strip(typeof x.value === 'string' ? x.value : (x.value?.Element_000 || '')).slice(0, 60)); } catch {}
    out.push(`[eq] ${eq.Type} | ${strip(eq.Name)} | ${eq.Grade} | ${tips.join(' || ')}`);
  }
  out.push(`[engraving] keys=${Object.keys(d.ArmoryEngraving || {}).join(',')} ${JSON.stringify(d.ArmoryEngraving ?? null).slice(0, 900)}`);
  out.push(`[gem] ${JSON.stringify(d.ArmoryGem ?? null).slice(0, 900)}`);
  out.push(`[arkPassive] ${JSON.stringify(d.ArkPassive ?? null).slice(0, 1200)}`);
  out.push(`[card] ${JSON.stringify(d.ArmoryCard ?? null).slice(0, 500)}`);
  const gems = await probe(`/armories/characters/${enc}/gems`);
  out.push(`[gems-endpoint] ${gems.status} ${gems.json ? JSON.stringify(gems.json).slice(0, 500) : gems.head}`);
  const skills = await probe(`/armories/characters/${enc}/combat-skills`);
  const sk = Array.isArray(skills.json) ? skills.json.filter(s => s.Level > 1).slice(0, 3) : skills.json;
  out.push(`[skills] ${skills.status} count=${Array.isArray(skills.json) ? skills.json.length : '-'} ${JSON.stringify(sk).slice(0, 900)}`);
  const cal = await probe('/gamecontents/calendar');
  out.push(`[calendar] ${cal.status} ${cal.json ? 'len=' + (cal.json.length ?? '?') + ' cats=' + [...new Set((cal.json || []).map(x => x.CategoryName))].join(',') : cal.head}`);
  const auc = await probe('/auctions/items', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ Sort: 'BUY_PRICE', CategoryCode: 210000, ItemName: '광휘', PageNo: 0, SortCondition: 'ASC' }) });
  out.push(`[auctions] ${auc.status} ${auc.json ? JSON.stringify(auc.json).slice(0, 300) : auc.head}`);
  const mkt = await probe('/markets/items', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ Sort: 'CURRENT_MIN_PRICE', CategoryCode: 50000, ItemName: '광휘의 보석', PageNo: 0, SortCondition: 'ASC' }) });
  out.push(`[market-gem] ${mkt.status} ${mkt.json ? JSON.stringify((mkt.json.Items || []).slice(0, 5).map(i => i.Name + '/' + i.CurrentMinPrice)) : mkt.head}`);

  const eq0 = (d.ArmoryEquipment || [])[0] || {};
  out.push(`[eq-keys] ${Object.keys(eq0).join(',')}`);
  out.push(`[eq-raw] ${JSON.stringify(eq0).slice(0, 700)}`);
  const eqA = (d.ArmoryEquipment || []).find(e => e.Type === '목걸이') || {};
  out.push(`[acce-raw] ${JSON.stringify(eqA).slice(0, 700)}`);
  out.push(`[ark-keys] ${Object.keys(d.ArkPassive || {}).join(',')} title=${d.ArkPassive?.Title} styles=${(d.ArkPassive?.Styles || []).map(s => s.Name + (s.IsLearned ? '*' : '')).join(',')}`);
  out.push(`[collectibles] ${JSON.stringify(d.Collectibles).slice(0, 400)}`);
  const skAll = Array.isArray(skills.json) ? skills.json : [];
  out.push(`[skill-keys] ${skAll[0] ? Object.keys(skAll[0]).join(',') : '-'}`);
  out.push(`[skill-gems] ${skAll.map(s => s.Name + ':' + JSON.stringify(s.Gems ?? s.Gem ?? s.Rune ?? null)).join(' | ').slice(0, 900)}`);
  const opts = await probe('/markets/options');
  out.push(`[market-options] ${opts.status} ${opts.json ? JSON.stringify(opts.json).slice(0, 1500) : opts.head}`);
  for (const nm of ['보석', '광휘', '성휘']) {
    const m = await probe('/markets/items', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ Sort: 'CURRENT_MIN_PRICE', CategoryCode: 0, ItemName: nm, PageNo: 0, SortCondition: 'ASC' }) });
    out.push(`[market-${nm}] ${m.status} ${m.json ? JSON.stringify((m.json.Items || []).slice(0, 8).map(i => i.Name + '/' + i.CurrentMinPrice)) : m.head}`);
  }

  for (const ty of ['무기', '목걸이', '팔찌', '성물', '완갑']) {
    const e = (d.ArmoryEquipment || []).find(x => x.Type === ty);
    if (!e) continue;
    let lines = [];
    try { for (const el of Object.values(JSON.parse(e.Tooltip))) { const v = el.value; lines.push(el.type + '=' + strip(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 220)); } } catch {}
    out.push(`[tip-${ty}] enhance=${e.EnhanceLevel}/${e.EnhanceTier} enchant=${e.EnchantLevel}\n  ` + lines.join('\n  '));
  }
  out.push(`[ark-stats] ${JSON.stringify(d.ArkPassive?.Stats).slice(0, 600)}`);
  out.push(`[eng-all] ${(d.ArmoryEngraving?.Effects || []).map(e => `${e.Name} ${e.Grade}Lv${e.Level} 강화${e.EnhanceLevel}`).join(' | ')}`);
  for (const nm of ['광휘', '성휘', '보석']) {
    const m = await probe('/markets/items', { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ Sort: 'CURRENT_MIN_PRICE', CategoryCode: 210000, ItemName: nm, PageNo: 0, SortCondition: 'ASC' }) });
    out.push(`[gem-market-${nm}] ${m.status} ${m.json ? JSON.stringify((m.json.Items || []).map(i => i.Name + '/' + i.CurrentMinPrice + '/' + Math.round(i.YDayAvgPrice))) : m.head}`);
  }
  return out.join('\n');
}

// 로스트아크 캐릭터/콘텐츠 명령어 디스패처
export async function handleLostark(msg, env) {
  if (msg.startsWith('!구조진단 ')) return await handleStructureDiag(msg.slice(6).trim(), env);

  // !정보
  if (msg.startsWith('!정보 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleCharacterInfo(name, env);
  }

  // !배럭/부캐/ㅂㅋ/ㅂㄹ/원정대/ㅇㅈㄷ
  for (const cmd of ['!배럭', '!부캐', '!ㅂㅋ', '!ㅂㄹ', '!원정대', '!ㅇㅈㄷ']) {
    if (msg.startsWith(cmd + ' ')) {
      const name = msg.slice(cmd.length + 1).trim();
      if (name) return await handleBarrak(name, env);
    }
  }

  // !보석
  if (msg.startsWith('!보석 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleGems(name, env);
  }

  // !스킬
  if (msg.startsWith('!스킬 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleSkills(name, env);
  }

  // !장비
  if (msg.startsWith('!장비 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleEquipment(name, env);
  }

  // !악세
  if (msg.startsWith('!악세 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleAccessories(name, env);
  }

  // !각인
  if (msg.startsWith('!각인 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleEngravings(name, env);
  }

  // !앜패/ㅇㅍ
  for (const cmd of ['!앜패', '!ㅇㅍ']) {
    if (msg.startsWith(cmd + ' ')) {
      const name = msg.slice(cmd.length + 1).trim();
      if (name) return await handleArkPassive(name, env);
    }
  }

  // !아크/ㅇㅋ
  for (const cmd of ['!아크', '!ㅇㅋ']) {
    if (msg.startsWith(cmd + ' ')) {
      const name = msg.slice(cmd.length + 1).trim();
      if (name) return await handleArkGrid(name, env);
    }
  }

  // !내실
  if (msg.startsWith('!내실 ')) {
    const name = msg.slice(4).trim();
    if (name) return await handleCollectibles(name, env);
  }

  // !낙원력/낙원/ㄴㅇㄹ/ㄴㅇ
  for (const cmd of ['!낙원력', '!낙원', '!ㄴㅇㄹ', '!ㄴㅇ']) {
    if (msg.startsWith(cmd + ' ')) {
      const name = msg.slice(cmd.length + 1).trim();
      if (name) return await handleParadisePower(name, env);
    }
  }

  // !섬/ㅅ/ㅆ
  if (['!섬', '!ㅅ', '!ㅆ'].includes(msg)) {
    return await handleIsland(env);
  }

  // !아바타
  if (msg.startsWith('!아바타 ')) {
    const name = msg.slice(5).trim();
    if (name) return await handleAvatar(name, env);
  }

  return null;
}
