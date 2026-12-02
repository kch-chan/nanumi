import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AuthLayout from '../../layouts/AuthLayout';
import HomeLayout from '../../layouts/HomeLayout';
import { useAuthStore } from '../../stores/authStore';
import ErrorPage from '../ErrorPage';
import HomePage from '../HomePage';
import LoginPage from '../LoginPage';
import MyPagePage from '../MyPagePage';
import NotFoundPage from '../NotFoundPage';
import SignupPage from '../SignupPage';

// 라우트 트리를 실제로 띄워서 본다
// 레이아웃은 Outlet 으로 자식을 받으므로 라우터 없이는 그릴 수 없음
function renderRoutes(
  routes: Parameters<typeof createMemoryRouter>[0],
  initial = '/',
) {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [initial] });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return render(<RouterProvider router={router} />, { wrapper: Wrapper });
}

describe('레이아웃', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('HomeLayout 은 헤더와 본문을 함께 그린다', () => {
    renderRoutes([
      {
        path: '/',
        element: <HomeLayout />,
        children: [{ index: true, element: <HomePage /> }],
      },
    ]);

    expect(screen.getByRole('link', { name: '나누미' })).toBeTruthy();
    expect(screen.getByText('빈 내용')).toBeTruthy();
  });

  it('AuthLayout 은 서비스 소개와 본문을 함께 그린다', () => {
    renderRoutes([
      {
        path: '/',
        element: <AuthLayout />,
        children: [{ index: true, element: <LoginPage /> }],
      },
    ]);

    expect(screen.getByRole('heading', { name: '나누미' })).toBeTruthy();
    expect(screen.getByText('우리 아파트 무료 나눔 서비스')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '로그인' })).toBeTruthy();
  });
});

describe('페이지', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('LoginPage 는 설명과 회원가입 링크를 함께 둔다', () => {
    renderRoutes([{ path: '/', element: <LoginPage /> }]);

    expect(screen.getByText('가입한 이메일로 로그인하세요.')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: '회원가입' }).getAttribute('href'),
    ).toBe('/signup');
  });

  it('SignupPage 는 약관 동의 단계부터 보여 준다', () => {
    renderRoutes([{ path: '/', element: <SignupPage /> }]);

    expect(screen.getByRole('heading', { name: '약관 동의' })).toBeTruthy();
  });

  it('MyPagePage 는 비로그인이면 로그인으로 안내한다', () => {
    renderRoutes([{ path: '/', element: <MyPagePage /> }]);

    expect(screen.getByText('로그인이 필요한 페이지입니다.')).toBeTruthy();
  });

  // 전에는 path="*" 라우트가 없어서 아무것도 그리지 않고 빈 화면만 남았음
  it('NotFoundPage 는 404 와 돌아가는 길을 보여 준다', () => {
    renderRoutes([{ path: '/', element: <NotFoundPage /> }]);

    expect(screen.getByText('404')).toBeTruthy();
    expect(screen.getByText('찾으시는 화면이 없습니다.')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: '처음으로 돌아가기' })
        .getAttribute('href'),
    ).toBe('/');
  });
});

// 화면을 그리는 중 예외가 나면 React 가 트리 전체를 내려서 완전히 빈 화면이 남음
// errorElement 가 그 자리를 대신 채운다
describe('ErrorPage', () => {
  afterEach(() => {
    cleanup();
  });

  // 라우트가 그려지기 전에 터뜨려서 errorElement 로 넘어가게 한다
  const 터지는라우트 = [
    {
      path: '/',
      loader: () => {
        throw new Error('일부러 낸 오류');
      },
      element: <p>안 보임</p>,
      errorElement: <ErrorPage />,
    },
  ];

  // loader 가 비동기라 첫 렌더에는 아직 아무것도 없음. 오류가 올라온 뒤를 본다
  it('예외가 나면 안내 문구로 자리를 채운다', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    renderRoutes(터지는라우트);

    expect(
      await screen.findByText('화면을 불러오는 중 문제가 생겼습니다.'),
    ).toBeTruthy();
    // 스택에는 내부 구조가 드러나므로 화면에는 내용을 띄우지 않고 콘솔에만 남긴다
    expect(screen.queryByText(/일부러 낸 오류/)).toBeNull();
    expect(error).toHaveBeenCalled();
  });

  it('"다시 시도" 를 누르면 새로 고친다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload },
    });

    renderRoutes(터지는라우트);

    fireEvent.click(await screen.findByRole('button', { name: '다시 시도' }));

    expect(reload).toHaveBeenCalledOnce();
  });
});
