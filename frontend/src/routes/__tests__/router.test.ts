import { describe, expect, it } from 'vitest';
import { router } from '../index';

// 경로 정의가 조용히 빠지면 그 화면만 빈 화면이 되므로 목록을 고정해 둔다
type RouteLike = { path?: string; index?: boolean; children?: RouteLike[] };

function 경로모으기(routes: RouteLike[], 부모 = ''): string[] {
  return routes.flatMap((route) => {
    // 최상위 경로와 "/" 로 시작하는 경로는 그대로 쓰고, 자식 경로만 부모에 이어 붙인다
    const 현재 = route.path
      ? 부모 === '' || route.path.startsWith('/')
        ? route.path
        : `${부모}/${route.path}`.replace('//', '/')
      : 부모;
    const 나 = route.path ? [현재] : [];
    return [...나, ...경로모으기(route.children ?? [], 현재)];
  });
}

describe('라우터', () => {
  const paths = 경로모으기(router.routes as RouteLike[]);

  it('주요 화면의 경로를 모두 들고 있다', () => {
    expect(paths).toContain('/');
    expect(paths).toContain('/mypage');
    expect(paths).toContain('/login');
    expect(paths).toContain('/signup');
  });

  // 이게 없으면 react-router 가 아무것도 그리지 않아 하얀 화면만 남음
  it('어디에도 걸리지 않는 경로를 받는 라우트가 맨 마지막에 있다', () => {
    expect(paths).toContain('*');
    expect(paths[paths.length - 1]).toBe('*');
  });

  // API 를 손으로 호출해 보는 화면이라 배포 빌드에는 넣지 않음
  it('확인용 화면은 개발 모드에서만 등록된다', () => {
    expect(paths.includes('/test')).toBe(import.meta.env.DEV);
  });

  // 라우터가 정규화한 뒤에는 errorElement 대신 hasErrorBoundary 로 남는다
  it('화면을 그리다 예외가 나도 빈 화면이 되지 않도록 오류 화면을 둔다', () => {
    const 화면묶음 = (
      router.routes as { hasErrorBoundary?: boolean; children?: unknown[] }[]
    ).filter((route) => route.children);

    expect(화면묶음.length).toBeGreaterThan(0);
    expect(화면묶음.every((route) => route.hasErrorBoundary)).toBe(true);
  });
});
