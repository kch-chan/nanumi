import { defineConfig } from 'vitest/config';

// 테스트 설정은 vite.config.ts 와 분리해 둠
// 브라우저 API(localStorage, window.location)를 쓰는 테스트가 있어서 jsdom 환경으로 돌림
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    restoreMocks: true,

    // 백엔드의 JaCoCo 와 같은 역할임. `pnpm test:coverage` 로 돌림
    coverage: {
      provider: 'v8',

      // text 는 터미널 표, html 은 줄 단위로 색칠된 보고서(coverage/index.html),
      // lcov 는 CI·에디터 확장이 읽는 형식임
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: 'coverage',

      // include 를 적어 둬야 "테스트가 한 줄도 건드리지 않은 파일" 도 0% 로 세어 줌
      // 적지 않으면 테스트가 불러온 파일만 분모에 들어가서 수치가 실제보다 높게 나옴
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        // 앱을 띄우는 진입점. 확인할 분기가 없음
        'src/main.tsx',
        // 타입 선언만 들어 있는 파일
        'src/**/*.d.ts',
        'src/types/**',
        // API 를 손으로 호출해 보는 개발용 화면임.
        // 라우터에서 import.meta.env.DEV 일 때만 등록되므로 배포 빌드에 들어가지 않음
        'src/features/test/**',
        'src/pages/TestPage.tsx',
      ],

      // 기준을 넘지 못하면 `vitest run --coverage` 가 실패함
      // 지금 실제로 나오는 수치에 맞춰 두었으므로, 덮이지 않은 코드가 들어오면 바로 걸림
      //
      // 올릴 때는 테스트를 먼저 쓰고 이 숫자를 함께 올릴 것. 반대로 내리지 말 것
      //
      // 100% 가 아닌 자리는 두 곳뿐이고 둘 다 테스트로는 닿을 수 없는 코드임
      //  - axiosInstance.ts : VITE_API_BASE_URL 이 없을 때 기동을 막는 throw.
      //    모듈을 불러오는 순간 한 번만 평가되고, 그 시점에는 이미 값이 있음
      //  - Modal.tsx : "누를 것이 하나도 없는 모달" 에서 Tab 을 눌렀을 때의 분기.
      //    닫기(×) 버튼이 조건 없이 항상 그려져서 그 상태 자체를 만들 수 없음
      //
      // 덮기 어려운 코드가 새로 생기면 순서대로 볼 것:
      //  1) 덮을 방법을 찾는다  2) 그 상태가 아예 생길 수 없게 설계를 바꾼다
      //  3) 그래도 안 되면 이유를 적고 exclude 에 넣는다. 기준을 내리지는 말 것
      thresholds: {
        statements: 98,
        branches: 95,
        functions: 100,
        lines: 99,
      },
    },
  },
});
