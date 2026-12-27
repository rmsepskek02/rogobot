// src/lostark-build.js — 로스트아크 데이터 가공 (2부 업데이트 대응, 2026-12-24)

import { getCharacterImage } from './lostark-api.js';

// API 응답 문자열에서 HTML 태그 제거 (<br> → \n 변환 후 나머지 태그 제거)
function stripHtml(str) {
  if (!str) return '';
  return String(str).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '');
}

// 스킬/노드 이름을 약어로 변환 (각 단어 첫 글자 조합)
function abbrevSkill(skillName) {
  return skillName.split(' ').map(w => w[0]).join('');
}

// 보석 칸 값에서 레벨 추출 (숫자/객체/문자열 모두 대응)
function gemLevel(g) {
  if (g == null) return null;
  if (typeof g === 'number') return g;
  if (typeof g === 'object') {
    if (g.Level != null) {
      const m = String(g.Level).match(/(\d+)/);
      return m ? parseInt(m[1], 10) : null;
    }
    const m = String(g.Name || '').match(/(\d+)레벨/);
    return m ? parseInt(m[1], 10) : null;
  }
  const m = String(g).match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

// 카카오링크 templateArgs 빌드 (전송은 모바일에서 담당)
export async function buildCharacterInfo(data, workerBase = '') {
  const profile = data['ArmoryProfile'];
  const equipment = data['ArmoryEquipment'] || [];
  const engraving = data['ArmoryEngraving'];
  const arkPassive = data['ArkPassive'] || {};
  const skills = data['ArmorySkills'] || [];

  const name = profile['CharacterName'];
  const itemLevel = profile['ItemAvgLevel'];
  const expLevel = profile['ExpeditionLevel'];
  const className = profile['CharacterClassName'];
  const server = profile['ServerName'];
  const combatPower = profile['CombatPower'];
  const templateId = 110730;

  // 무기 슬롯 재련 단계
  const weaponEq = equipment.find(eq => eq['Type'] === '무기');
  const weapon = weaponEq ? `무기 ${weaponEq['EnhanceLevel'] ?? 0}단계` : '';

  // 각인: 첫 글자 + 등급 약어 + 레벨 + 슬롯 강화 단계
  let engravings = '';
  for (const e of (engraving?.['Effects'] || [])) {
    const n = e['Name'].slice(0, 1);
    engravings += `${n}${e['Level']}`;
    if (e['EnhanceLevel']) engravings += `[${e['EnhanceLevel']}]`;
    engravings += ' ';
  }
  engravings = engravings.trim() || '미설정';

  // 보석: 스킬별 피해/가속 칸 레벨 집계
  const dmg = [], haste = [];
  for (const sk of skills) {
    const d = gemLevel(sk['DamageGem']);
    const h = gemLevel(sk['HasteGem']);
    if (d) dmg.push(d);
    if (h) haste.push(h);
  }
  dmg.sort((a, b) => b - a); haste.sort((a, b) => b - a);
  const summarize = arr => {
    const counts = {};
    for (const v of arr) counts[v] = (counts[v] || 0) + 1;
    return Object.entries(counts).sort((a, b) => b[0] - a[0])
      .map(([lv, c]) => c > 1 ? `${lv}x${c}` : `${lv}`).join('·');
  };
  const gems4 = (dmg.length || haste.length)
    ? [dmg.length ? `피해 ${summarize(dmg)}` : '', haste.length ? `가속 ${summarize(haste)}` : ''].filter(Boolean).join(' / ')
    : '보석 미배치';

  // 스탯
  let maxHp = '', atk = '', statExtra = '';
  for (const s of (profile['Stats'] || [])) {
    if (s['Type'] === '최대 생명력') maxHp = s['Value'];
    else if (s['Type'] === '공격력') atk = s['Value'];
    else if (parseInt(s['Value']) >= 100) statExtra += `${s['Type']}${s['Value']} `;
  }
  const comma = v => v ? Number(v).toLocaleString('ko-KR') : v;
  const stats = `공 ${comma(atk)} · 최생 ${comma(maxHp)}\n${statExtra.trimEnd()}`;

  // 아크패시브: Title + 습득 노드 약어
  const arkTitle = arkPassive['Title'] || '';
  const learned = (arkPassive['Styles'] || []).filter(s => s['IsLearned']);
  const arkChar = learned.map(s => abbrevSkill(s['Name'])).join(' ');

  // 코어 등급 집계 → description 필드
  const arkGrid = data['ArkGrid'];
  let coreGrade = '';
  if (arkGrid && arkGrid['Slots']) {
    const gradeMap = { '고대': 0, '전설': 0, '유물': 0, '영웅': 0 };
    for (const slot of arkGrid['Slots']) {
      if (slot['Grade'] in gradeMap) gradeMap[slot['Grade']]++;
    }
    const abbr = [['고대', '고'], ['전설', '전'], ['유물', '유'], ['영웅', '영']];
    coreGrade = abbr.filter(([g]) => gradeMap[g] > 0).map(([g, a]) => `${gradeMap[g]}${a}`).join('');
  }

  // 아크그리드 젬 레벨 합
  let gemSum = 0;
  for (const ef of (arkGrid?.['Effects'] || [])) gemSum += parseInt(ef['Level']) || 0;
  const coreText = coreGrade ? (gemSum ? `${coreGrade} · 젬 ${gemSum}` : coreGrade) : (gemSum ? `젬 ${gemSum}` : '');

  // 낙원력 (보주 툴팁)
  let paradise = '';
  const bouju = equipment.find(eq => eq['Type'] === '보주');
  if (bouju) {
    try {
      for (const el of Object.values(JSON.parse(bouju['Tooltip']))) {
        const v = el?.value?.Element_001;
        if (typeof v === 'string') {
          const m = v.match(/낙원력\s*:\s*([\d,]+)/);
          if (m) paradise = `낙원력 ${Math.round(parseInt(m[1].replace(/,/g, ''), 10) / 10000).toLocaleString('ko-KR')}만`;
        }
      }
    } catch {}
  }

  const title = `전투력 ${combatPower}`;
  const description = [server, className, arkTitle, coreText, paradise].filter(Boolean).join(' / ');
  const imageUrl = profile['CharacterImage'] || await getCharacterImage(name);
  const imageString = imageUrl.replace('https://img.lostark.co.kr/armory/', '');

  return {
    __kakaolink: {
      templateId,
      templateArgs: {
        header: [profile['Title'], name].filter(Boolean).join(' '),
        title,
        engravings,
        gems4,
        combatPower: `${itemLevel} (${expLevel})`,
        stat: stats,
        character: profile['GuildName'] || '-',
        description,
        card: '',
        badge: (() => {
          const icon = arkPassive['Icon'] || '';
          const m = icon.match(/ark_passive_([a-z]+)_(\d+)\.png/);
          const known = ['bd17', 'lm2'];
          if (!m || !workerBase || !known.includes(m[1] + m[2])) return icon;
          const cp = parseFloat(String(combatPower).replace(/,/g, '')) || 0;
          const tier = cp >= 8800 ? 0 : cp >= 5700 ? 1 : cp >= 3400 ? 2 : 3;
          return `${workerBase}/g/BADGE${(m[1] + m[2]).toUpperCase()}${tier}`;
        })(),
        illoa: name,
        image: imageUrl,
        imageurl: imageString,
      },
    },
  };
}

// 아이템 레벨별 주급 골드 — [최소레벨, 비귀속골드, 귀속골드] 내림차순
// 2부: 엔드 콘텐츠(벨가르딘/세르카/지평의 성당) 주 2회, 파티 모드 기준 최적 조합
const GOLD_TABLE = [
  [1790, 123000, 16000],  // 벨 나메 + 세르카 나메
  [1765,  94500, 31500],  // 벨 마스터 + 세르카 나메
  [1740,  50000, 50000],  // 벨 하드 + 세르카 마스터
  [1715,  10500, 71500],  // 세르카 하드 + 성당 하드
  [1700,      0, 60000],  // 세르카 노말 + 성당 노말 (전액 귀속)
];

// ── !배럭/부캐 — 배럭 목록 + 주급 계산 (6캐릭 이후는 전액 귀속) ──
export function buildCharacters(data) {
  if (!data || !data.length) return '캐릭터를 찾을 수 없습니다.';

  const sorted = [...data].sort((a, b) => {
    const x = parseFloat(a.ItemAvgLevel.replace(/,/g, ''));
    const y = parseFloat(b.ItemAvgLevel.replace(/,/g, ''));
    return y - x;
  });

  const mainServer = sorted[0].ServerName;
  let goldFree = 0, goldBound = 0, goldExtraBound = 0;
  // 7번째부터 귀속 합산 선계산 (6캐릭 합산 아래 표시용)
  let preCount = 0;
  for (const ch of sorted) {
    if (ch.ServerName !== mainServer) continue;
    preCount++;
    if (preCount <= 6) continue;
    const lv = parseInt(ch.ItemAvgLevel.replace(/,/g, ''), 10);
    const entry = GOLD_TABLE.find(([min]) => lv >= min);
    if (entry) goldExtraBound += entry[1] + entry[2];
  }
  let out = `[${mainServer}]\n`;
  let mainCount = 0;

  for (const ch of sorted) {
    if (ch.ServerName !== mainServer) continue;
    const lv = parseInt(ch.ItemAvgLevel.replace(/,/g, ''), 10);
    const entry = GOLD_TABLE.find(([min]) => lv >= min);
    if (mainCount < 6 && entry) { goldFree += entry[1]; goldBound += entry[2]; }
    out += `Lv${ch.ItemAvgLevel.replace(/,/g, '')} [${ch.CharacterClassName.substring(0, 2)}] ${ch.CharacterName}\n`;
    mainCount++;
    if (mainCount === 6) {
      out += `●주급 [${goldFree}G]\n`;
      if (goldBound > 0) out += `●귀속 [${goldBound}G]\n`;
      if (goldExtraBound > 0) out += `●7번째부터 귀속 [${goldExtraBound}G]\n`;
      out += '\u200b'.repeat(500) + '\n';
    }
  }
  if (mainCount <= 6) {
    out += `●주급 [${goldFree}G]\n`;
    if (goldBound > 0) out += `●귀속 [${goldBound}G]\n`;
  }

  return out.trimEnd();
}

// 보석 표기: [피해10 가속9] / [피해10] / [가속10]
function gemLabel(d, h) {
  if (d && h) return `[피해${d} 가속${h}]`;
  if (d) return `[피해${d}]`;
  if (h) return `[가속${h}]`;
  return '';
}

// ── !보석 — 스킬별 보석 배치 ──
export function buildGems(skills) {
  if (!skills || !Array.isArray(skills)) return '쌀';
  const entries = [];
  for (const sk of skills) {
    const d = gemLevel(sk.DamageGem);
    const h = gemLevel(sk.HasteGem);
    if (!d && !h) continue;
    const rank = d && h ? 0 : d ? 1 : 2;
    entries.push({ rank, line: `${gemLabel(d, h)} ${sk.Name}` });
  }
  entries.sort((a, b) => a.rank - b.rank);
  return entries.length ? entries.map(e => e.line).join('\n') : '보석 미배치';
}

// ── !스킬 — 스킬 정보 (레벨/트라이포드/보석) ──
export function buildSkills(data) {
  if (!data || !Array.isArray(data) || !data.length) return '평타맨';

  const used = data.filter(s => parseInt(s.Level) > 1);
  used.sort((a, b) => parseInt(b.Level) - parseInt(a.Level));
  if (!used.length) return '평타맨';

  let out = '';
  for (const sk of used) {
    const d = gemLevel(sk.DamageGem);
    const h = gemLevel(sk.HasteGem);
    const gem = gemLabel(d, h);
    out += `Lv${sk.Level} [${sk.Name}]${gem ? ' ' + gem : ''}\n   `;
    for (const tri of (sk.Tripods || [])) {
      if (tri.IsSelected) {
        const parts = tri.Name.split(' ');
        out += parts.length < 2 ? parts[0].slice(0, 2) : parts.map(p => p.slice(0, 1)).join('');
        out += ' ';
      }
    }
    out += '\n';
  }
  return out.trimEnd();
}

// ── !장비 — 장비 전체 (슬롯 재련 + 마력 주입 위상) ──
export function buildEquipment(data) {
  const equipment = data.ArmoryEquipment || [];
  if (!equipment.length) return '알몸';

  const refineParts = ['무기', '완갑', '투구', '견갑', '상의', '하의', '장갑', '허리띠'];
  const enchantParts = ['목걸이', '귀걸이', '반지', '팔찌', '성물', '인장'];
  let out = '[슬롯 재련]\n';
  for (const partType of refineParts) {
    const eq = equipment.find(e => e.Type === partType);
    const label = partType === '허리띠' ? '허리' : partType;
    out += eq ? `${label} [${eq.EnhanceLevel ?? 0}] (${eq.Grade})\n` : `${label}: 없음\n`;
  }
  out += '\n[마력 주입]\n';
  for (const partType of enchantParts) {
    for (const eq of equipment.filter(e => e.Type === partType)) {
      const label = partType.length === 2 ? partType + '\u3000' : partType;
      out += `${label} [${eq.EnchantLevel ?? 0}] (${eq.Grade})\n`;
    }
  }
  return out.trimEnd();
}

// ── !각인 — 각인 상세 ──
export function buildEngravings(data) {
  const engraving = data.ArmoryEngraving;
  if (!engraving?.Effects?.length) return '응애';
  return engraving.Effects
    .map(e => `[${e.Grade}] ${e.Name} Lv.${e.Level} (슬롯 ${e.EnhanceLevel ?? 0}단계)`)
    .join('\n');
}

// ── !앜패 — 아크패시브 ──
export function buildArkPassive(data) {
  const arkPassive = data.ArkPassive;
  if (!arkPassive?.Title) return '미설정';

  let out = `[${arkPassive.Title}]\n`;
  for (const s of (arkPassive.Styles || [])) {
    if (s.IsLearned) out += `- ${s.Name}\n`;
  }
  const stats = (arkPassive.Stats || []).filter(s => s.Point > 0);
  if (stats.length) {
    out += '\n[전투 특성]\n';
    for (const s of stats) out += `${s.Name} ${s.Point}\n`;
  }
  return out.trimEnd();
}

// ── !아크 — 아크그리드 ──
function parseCoreInfo(coreName, corePoint, coreGrade) {
  try {
    const parts = coreName.split(' : ');
    if (parts.length >= 2) {
      return `[${coreGrade}]${parts[0].replace(' 코어', '')} : ${parts[1]} ${corePoint}P`;
    }
  } catch {}
  return `${coreName} ${corePoint}P`;
}

export function buildArkGrid(data) {
  const arkGrid = data.ArkGrid;
  if (!arkGrid) return '조빱!!!';

  let out = '[코어]\n';
  for (const slot of (arkGrid.Slots || [])) {
    out += parseCoreInfo(slot.Name, slot.Point, slot.Grade) + '\n';
  }
  out += '\n[젬]\n';
  for (const ef of (arkGrid.Effects || [])) {
    out += `Lv.${ef.Level} ${stripHtml(ef.Tooltip)}`
      .replace('아군 피해량 강화 효과', '아피강')
      .replace('아군 공격력 강화 효과', '아공강')
      .replace('보스 등급 이상 몬스터에게 주는 피해', '보스 피해') + '\n';
  }
  return out.trimEnd();
}

// 수집품 이름 약어 치환 맵
const COLLECTIBLE_NAMES = {
  '모코코 씨앗': '모코코',
  '섬의 마음': '섬마',
  '위대한 미술품': '\n미술품',
  '거인의 심장': '거심',
  '이그네아의 징표': '\n이그네아',
  '항해 모험물': '모험물',
  '세계수의 잎': '\n세계수',
  '오르페우스의 별': '별',
  '기억의 오르골': '\n오르골',
  '크림스네일의 해도': '해도',
};

// ── !내실 — 내실 (수집품/성향/스포) ──
export function buildCollectibles(profileData, collectiblesData) {
  if (!profileData || !collectiblesData) return '응애';

  let out = `템/원/전/영: ${profileData.ItemAvgLevel.slice(0, -3)}/${profileData.ExpeditionLevel}/${profileData.CharacterLevel}/${profileData.TownLevel}`;
  out += `\n스포: ${profileData.UsingSkillPoint} / ${profileData.TotalSkillPoint}\n`;
  out += '\n< 성향 >\n';
  for (let i = 0; i < (profileData.Tendencies || []).length; i++) {
    out += `${profileData.Tendencies[i].Type}: ${profileData.Tendencies[i].Point} `;
    if (i === 1) out += '\n';
  }
  out += '\n\n< 수집품 >\n';
  for (const c of (collectiblesData || [])) out += `${c.Type}: ${c.Point} `;

  for (const [from, to] of Object.entries(COLLECTIBLE_NAMES)) out = out.replace(from, to);
  return out.trimEnd();
}

// ── !낙원 — 낙원력 (charEquipMap: 삽입 순서 보장, mainName 첫 번째) ──
function getCharParadisePower(equipJSON) {
  const result = { hasBouju: false, paradisePower: '0' };
  if (!equipJSON) return result;

  for (const eq of (equipJSON.ArmoryEquipment || [])) {
    if (eq.Type !== '보주') continue;
    result.hasBouju = true;
    try {
      const obj = JSON.parse(eq.Tooltip);
      for (const el of Object.values(obj)) {
        const v = el?.value?.Element_001;
        if (typeof v === 'string') {
          const m = v.match(/낙원력\s*:\s*([\d,]+)/);
          if (m) result.paradisePower = parseInt(m[1].replace(/,/g, ''), 10).toLocaleString('ko-KR');
        }
      }
    } catch {}
    break;
  }
  return result;
}

export function buildParadisePower(charEquipMap, mainName) {
  let result = '';
  let i = 0;

  for (const [name, equipData] of Object.entries(charEquipMap)) {
    const p = getCharParadisePower(equipData);
    const line = p.hasBouju ? `${name}: ${p.paradisePower}\n` : `${name}: 보주 미착용\n`;

    if (name === mainName) {
      result += line + '\n▼ 원정대 전체보기\n';
    } else {
      if (i === 5) result += '\u200b'.repeat(500);
      result += line;
      i++;
    }
  }

  return result.trimEnd();
}

// ── !유각 — 유각 가격 ──
export function buildEngravis(data1, data2) {
  if (!data1 || !data2) return '장사안함';
  let out = '전날평균가 / 최저가 / 이름\n';
  for (const item of (data1.Items || [])) {
    out += `${Math.round(item.YDayAvgPrice)} / ${item.CurrentMinPrice} / ${item.Name}\n`;
  }
  const items2 = data2.Items || [];
  for (let i = 0; i < Math.ceil(items2.length / 2); i++) {
    out += `${Math.round(items2[i].YDayAvgPrice)} / ${items2[i].CurrentMinPrice} / ${items2[i].Name}\n`;
  }
  return out.trimEnd().replace(/ 각인서/g, '').replace(/유물 /g, '');
}

// ── !서폿유각 — 서폿 유각 가격 ──
export function buildEngravisForSupport(dataArr) {
  if (!dataArr || dataArr.some(d => !d)) return '장사안함';
  let out = '전날평균가 / 최저가 / 이름\n';
  for (const d of dataArr) {
    for (const item of (d.Items || [])) {
      out += `${Math.round(item.YDayAvgPrice)} / ${item.CurrentMinPrice} / ${item.Name}\n`;
    }
  }
  return out.trimEnd().replace(/ 각인서/g, '').replace(/유물 /g, '');
}

// ── !ㅇㄱㄹ — 성장 재료 가격 ──
export function buildEgir(dataArr) {
  if (!dataArr || dataArr.some(d => !d)) return '장사안함';
  let out = '전날평균가 / 최저가 / 이름\n';
  for (const d of dataArr) {
    for (const item of (d.Items || [])) {
      out += `${Math.round(item.YDayAvgPrice)} / ${item.CurrentMinPrice} / ${item.Name}\n`;
    }
  }
  return out.trimEnd();
}

// ── !젬가격 — 젬 가격 ──
export function buildGemPrice(data1, data2) {
  if (!data1 || !data2) return '장사안함';
  let out = '등급 이름 / 전날평균가 / 최저가\n';
  for (const item of [...(data1.Items || []), ...(data2.Items || [])]) {
    if (item.Grade === '고급') continue;
    out += `${item.Grade} ${item.Name} / ${Math.round(item.YDayAvgPrice)} / ${item.CurrentMinPrice}\n`;
  }
  return out.trimEnd().replace(/의 젬/g, '');
}

// ── !보석가격 — 거래소 보석 가격 (광휘 1~10, 성휘 11~12) ──
export function buildGemBuyPrice(dataArr) {
  if (!dataArr || dataArr.some(d => !d)) return '장사안함';
  const items = dataArr.flatMap(d => d.Items || []);
  if (!items.length) return '장사안함';
  items.sort((a, b) => {
    const la = parseInt(a.Name) || 0, lb = parseInt(b.Name) || 0;
    return lb - la;
  });
  const fmt = n => Math.round(n).toLocaleString('ko-KR');
  let out = '<보석 거래소 가격>\n이름 / 최저가 / 전날평균가\n';
  for (const item of items) {
    const name = item.Name.replace(/의 보석/g, '').replace(/^(\d+)레벨/, (m, lv) => lv.padStart(2, ' ') + '레벨');
    out += `${name}  ${fmt(item.CurrentMinPrice)} / ${fmt(item.YDayAvgPrice)}\n`;
  }
  return out.trimEnd();
}

// ── !가격 — 거래소 검색 파라미터 생성 ──
export function makeMarketParam(command) {
  let categoryCode = 40000, itemGrade = '', characterClass = '', sortCondition = '';

  const catMap = [
    ['아바타', 20000], ['각인', 40000], ['재료', 50000], ['배템', 60000],
    ['요리', 70000], ['생활', 90000], ['모험', 100000], ['항해', 110000],
    ['펫', 140000], ['탈것', 160000], ['보석', 210000], ['주문서', 250000], ['기타', 170000],
  ];
  for (const [k, v] of catMap) { if (command.includes(k)) { categoryCode = v; break; } }

  for (const g of ['일반', '고급', '희귀', '영웅', '전설', '유물', '고대']) {
    if (command.includes(g)) { itemGrade = g; break; }
  }

  const classMap = [
    ['버서커', '버서커'], ['디트', '디스트로이어'], ['인파', '인파이터'],
    ['기공', '기공사'], ['창술', '창술사'], ['스커', '스트라이커'],
    ['블레', '블레이드'], ['데모닉', '데모닉'], ['리퍼', '리퍼'],
    ['호크', '호크아이'], ['데헌', '데빌헌터'], ['블래', '블래스터'],
    ['워로드', '워로드'], ['스카', '스카우터'], ['건슬', '건슬링어'],
    ['도화가', '도화가'], ['기상', '기상술사'], ['홀나', '홀리나이트'],
    ['슬레', '슬레이어'], ['알카', '아르카나'], ['서머너', '서머너'],
    ['바드', '바드'], ['소서', '소서리스'], ['배마', '배틀마스터'],
    ['트레이서', '트레이서'],
  ];
  for (const [k, v] of classMap) { if (command.includes(k)) { characterClass = v; break; } }

  if (command.includes('높은순')) sortCondition = 'DESC';
  else if (command.includes('낮은순')) sortCondition = 'ASC';

  return { categoryCode, itemGrade, characterClass, sortCondition };
}

// ── !가격 — 거래소 검색 결과 포맷 ──
export function buildMarket(data) {
  if (!data) return '장사안함';
  let out = '등급 / 전날평균가 / 최저가 / 이름\n';
  for (const item of (data.Items || [])) {
    out += `${item.Grade} / ${item.YDayAvgPrice} / ${item.CurrentMinPrice} / ${item.Name}\n`;
  }
  return out.trimEnd();
}
