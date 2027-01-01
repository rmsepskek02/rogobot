// 2부 업데이트 대응 빌더 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCharacters, buildGems, buildSkills, buildEquipment,
  buildEngravings, buildArkPassive, buildGemBuyPrice,
} from '../src/lostark-build.js';

const char = (name, lv) => ({ ServerName: '루페온', CharacterName: name, CharacterClassName: '바드', ItemAvgLevel: lv });

test('배럭 주급은 2부 골드표로 계산하고 7번째부터 귀속으로 분리한다', () => {
  const data = [char('a', '1,809.00'), char('b', '1,790.00'), char('c', '1,765.00'),
    char('d', '1,740.00'), char('e', '1,715.00'), char('f', '1,700.00'), char('g', '1,790.00')];
  const out = buildCharacters(data, { a: '12,000', b: '11,000', c: '10,000', d: '9,000', e: '8,000', f: '7,000', g: '6,000' });
  assert.match(out, /12,000  \[바드\] a/);
  assert.match(out, /●주급 \[401000G\]/);
  assert.match(out, /●귀속 \[245000G\]/);
  assert.match(out, /●7번째부터 귀속 \[139000G\]/);
});

test('보석은 스킬별 피해/가속 칸으로 표시한다', () => {
  const skills = [
    { Name: '소나티네', Level: 10, DamageGem: { Level: 10 }, HasteGem: { Level: 9 }, Tripods: [] },
    { Name: '행진곡', Level: 7, DamageGem: null, HasteGem: null, Tripods: [] },
  ];
  assert.equal(buildGems(skills), '[피해10 가속9] 소나티네');
  assert.equal(buildGems([{ Name: 'x', DamageGem: null, HasteGem: null }]), '보석 미배치');
});

test('스킬은 룬 없이 레벨/트라이포드/보석을 표시한다', () => {
  const out = buildSkills([
    { Name: '소나티네', Level: 10, DamageGem: 10, HasteGem: null, Tripods: [{ Name: '빠른 준비', IsSelected: true }] },
    { Name: '평타', Level: 1, Tripods: [] },
  ]);
  assert.match(out, /Lv10 \[소나티네\] \[피해10\]/);
  assert.doesNotMatch(out, /평타/);
});

test('장비는 슬롯 재련과 마력 주입을 함께 표시한다', () => {
  const out = buildEquipment({ ArmoryEquipment: [
    { Type: '무기', Grade: '고대', EnhanceLevel: 25, EnchantLevel: 0 },
    { Type: '목걸이', Grade: '고대', EnhanceLevel: 0, EnchantLevel: 8 },
  ]});
  assert.match(out, /무기 \[25\] \(고대\)/);
  assert.match(out, /목걸이 \[8\] \(고대\)/);
});

test('각인은 등급/레벨/슬롯 단계를 표시한다', () => {
  const out = buildEngravings({ ArmoryEngraving: { Effects: [
    { Name: '각성', Grade: '유물', Level: 4, EnhanceLevel: 7 },
  ]}});
  assert.equal(out, '[유물] 각성 Lv.4 (슬롯 7단계)');
});

test('앜패는 Title과 습득 노드를 표시한다', () => {
  const out = buildArkPassive({ ArkPassive: {
    Title: '절실한 구원',
    Styles: [{ Name: '완벽한 화음', IsLearned: true }, { Name: '미습득', IsLearned: false }],
    Stats: [{ Name: '특화', Point: 10 }],
  }});
  assert.match(out, /\[절실한 구원\]/);
  assert.match(out, /- 완벽한 화음/);
  assert.doesNotMatch(out, /미습득/);
});

test('보석가격은 비싼 레벨부터 이름/최저가/전날평균가 순으로 정렬한다', () => {
  const out = buildGemBuyPrice([
    { Items: [{ Name: '10레벨 광휘의 보석', YDayAvgPrice: 100, CurrentMinPrice: 90 }] },
    { Items: [{ Name: '11레벨 성휘의 보석', YDayAvgPrice: 200, CurrentMinPrice: 190 }] },
  ]);
  assert.ok(out.indexOf('11레벨') < out.indexOf('10레벨'));
  assert.match(out, /11레벨 성휘  190 \/ 200/);
});
