# 스페이스픽 (SpacePick)

우주를 달리는 2D 로그라이크 슈팅 웹 게임. 모바일 세로 화면(390×844)에 맞춰 만들었고
데스크톱에서는 가운데에 세로 화면으로 표시됩니다. 설치 없이 브라우저에서 바로 플레이합니다.

- 라이브: https://space-pick.vercel.app
- 스택: Vite + React + TypeScript + HTML5 Canvas 2D + Web Audio API (외부 에셋 없이 전부 코드로 그립니다)

## 플레이

- **이동**: 화면을 터치해 드래그 (데스크톱은 마우스 드래그, 방향키/WASD)
- **사격**: 자동. 기본 레이저는 0.2초 간격으로 발사됩니다.
- **무기 3종**: 직선 레이저 · 가장 가까운 적을 쫓는 유도탄 · 주위를 도는 궤도 방패
- **강화**: 100점마다 게임이 멈추고 강화 카드 3장 중 1장을 고릅니다
  (공격력 +1, 발사 속도, 최대 체력 +1, 궤도 방패 +1, 유도탄 +1, 이동 속도)
- **진행**: 스테이지 1(일반·빠른 적) → 2(탱커·지그재그) → 3(자폭) 각 30초, 이후 보스
- **보스**: 부채꼴 탄 · 직선 연속 탄 · 돌진 후 복귀의 3패턴 반복, 격파하면 클리어
- **기록**: 최고 점수는 `localStorage`(`spacepick.best.v1`)에 저장
- **사운드**: Web Audio로 합성한 효과음과 스테이지별 BGM. 우상단 버튼으로 음소거.

## 개발

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc --noEmit && vite build → dist/
npm run preview  # dist 미리보기
```

## 검증

`scripts/qa.mjs`는 Playwright로 390×844 뷰포트에서 타이틀 → 시작 → 드래그 이동 → 자동 사격/점수 →
피격/체력 → 레벨업 카드(게임 정지) → 카드 선택 → 일시정지/음소거 → 스테이지 전환 →
보스 3패턴 → 클리어 → 게임오버 → 최고 기록 유지까지 실제로 조작하며 확인하고
`downloads/space-pick-2026-12-05/`에 스크린샷을 남깁니다.

```bash
# 워크스페이스 기준
cd e2e && node space-pick-qa.mjs
```

## 구조

```
src/
  App.tsx            화면(타이틀·HUD·강화 카드·일시정지·결과) UI
  styles.css         네온 우주 테마 스타일
  game/engine.ts     게임 루프, 적/무기/보스/파티클/충돌/카메라 셰이크
  game/audio.ts      Web Audio 효과음 + 스테이지별 BGM 스케줄러
  game/types.ts      업그레이드 카드 정의와 공용 타입
scripts/qa.mjs       모바일 뷰포트 자동 검증 스크립트
```
