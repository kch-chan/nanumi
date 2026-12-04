import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../api/auth';
import { useAuthStore } from '../../stores/authStore';
import type { UserResponse } from '../../types/auth';
import Header from '../Header';

const user: UserResponse = {
  id: 1,
  nickname: '나눔이',
  aptName: '행복아파트',
  dong: '101',
  ho: '1203',
  role: 'USER',
};

function renderHeader() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(<Header />, { wrapper: Wrapper });
}

describe('Header', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('서비스명은 로그인 여부와 상관없이 보이고 홈으로 간다', () => {
    renderHeader();

    const logo = screen.getByRole('link', { name: '나누미' });
    expect(logo.getAttribute('href')).toBe('/');
  });

  describe('비로그인', () => {
    it('로그인 버튼만 보인다', () => {
      renderHeader();

      const login = screen.getByRole('link', { name: '로그인' });
      expect(login.getAttribute('href')).toBe('/login');
      expect(screen.queryByText('로그아웃')).toBeNull();
      expect(screen.queryByText(/마이페이지/)).toBeNull();
    });

    // <a> 안에 <button> 을 넣으면 HTML 명세 위반이라 링크를 버튼 모양으로만 꾸며 둠
    it('로그인은 버튼이 아니라 링크다', () => {
      const { container } = renderHeader();

      expect(container.querySelector('a button')).toBeNull();
    });
  });

  describe('로그인', () => {
    beforeEach(() => {
      useAuthStore
        .getState()
        .setAuth({ accessToken: 'a', refreshToken: 'r', user });
    });

    it('닉네임을 붙인 마이페이지 링크와 로그아웃 버튼이 보인다', () => {
      renderHeader();

      const mypage = screen.getByRole('link', { name: '나눔이 마이페이지' });
      expect(mypage.getAttribute('href')).toBe('/mypage');
      expect(screen.getByRole('button', { name: '로그아웃' })).toBeTruthy();
      expect(screen.queryByRole('link', { name: '로그인' })).toBeNull();
    });

    // 회원 정보가 비어 있으면 "{빈칸} 마이페이지" 가 되어 어색해짐
    it('회원 정보가 없으면 "마이페이지" 만 보여 준다', () => {
      useAuthStore.setState({ user: null });
      renderHeader();

      expect(screen.getByRole('link', { name: '마이페이지' })).toBeTruthy();
    });

    it('로그아웃을 누르면 서버에 알리고 로컬 상태를 비운다', async () => {
      const logout = vi
        .spyOn(authApi, 'logout')
        .mockResolvedValue({ code: 'NMS4001', message: '로그아웃되었습니다.' });
      renderHeader();

      fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

      await waitFor(() => {
        expect(useAuthStore.getState().isLoggedIn).toBe(false);
      });
      // 이 기기만 로그아웃하도록 리프레시 토큰을 함께 보냄
      expect(logout).toHaveBeenCalledWith('r');
    });

    // 토큰이 이미 만료된 상태에서 누르면 서버는 401 을 줌
    // 그때 로컬 상태를 안 지우면 헤더는 계속 로그인으로 보이고 다시는 로그아웃할 수 없음
    it('서버가 실패해도 화면은 로그아웃 상태가 된다', async () => {
      vi.spyOn(authApi, 'logout').mockRejectedValue(new Error('401'));
      renderHeader();

      fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

      await waitFor(() => {
        expect(useAuthStore.getState().isLoggedIn).toBe(false);
      });
    });
  });
});
