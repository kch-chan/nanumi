import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../../api/auth';
import { useAuthStore } from '../../../stores/authStore';
import type { UserResponse } from '../../../types/auth';
import LoginForm from '../LoginForm';

const user: UserResponse = {
  id: 1,
  nickname: '나눔이',
  aptName: '행복아파트',
  dong: '101',
  ho: '1203',
  role: 'USER',
};

// 성공하면 홈으로 보내므로, 홈 자리에 표식을 둬서 이동했는지 본다
function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginForm />} />
          <Route path="/" element={<p>홈 화면</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const 입력 = (라벨: string, 값: string) =>
  fireEvent.change(screen.getByLabelText(라벨), { target: { value: 값 } });

const 제출 = () =>
  fireEvent.click(screen.getByRole('button', { name: '로그인' }));

describe('LoginForm', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('이메일·비밀번호 칸과 로그인 버튼을 그린다', () => {
    renderForm();

    expect(screen.getByLabelText('이메일')).toBeTruthy();
    expect(screen.getByLabelText('비밀번호')).toBeTruthy();
    expect(screen.getByRole('button', { name: '로그인' })).toBeTruthy();
  });

  it('비워 두고 누르면 칸마다 알려 주고 서버로 보내지 않는다', async () => {
    const login = vi.spyOn(authApi, 'login');
    renderForm();

    제출();

    expect(await screen.findByText('이메일을 입력해 주세요.')).toBeTruthy();
    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it('성공하면 토큰을 담고 홈으로 간다', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({
      code: 'NMS3001',
      message: '로그인에 성공하였습니다',
      accessToken: 'access',
      refreshToken: 'refresh',
      user,
    });
    renderForm();

    입력('이메일', 'test@apt.com');
    입력('비밀번호', 'Apt!2345');
    제출();

    expect(await screen.findByText('홈 화면')).toBeTruthy();
    expect(useAuthStore.getState().isLoggedIn).toBe(true);
    expect(useAuthStore.getState().user?.nickname).toBe('나눔이');
  });

  // 서버는 어느 칸이 틀렸는지 알려 주지 않음(계정이 있는지가 드러나므로)
  // 그래서 오류는 칸 아래가 아니라 폼 하단에 한 줄로 둠
  it('실패하면 서버 문구를 폼 하단에 띄운다', async () => {
    vi.spyOn(authApi, 'login').mockRejectedValue(
      Object.assign(new Error('401'), {
        isAxiosError: true,
        response: {
          data: {
            status: 401,
            message: '이메일 또는 비밀번호가 올바르지 않습니다.',
          },
        },
      }),
    );
    renderForm();

    입력('이메일', 'test@apt.com');
    입력('비밀번호', '틀린비번!1');
    제출();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('이메일 또는 비밀번호가 올바르지 않습니다.');
    // 실패하면 그 화면에 머무른다
    expect(screen.queryByText('홈 화면')).toBeNull();
    expect(useAuthStore.getState().isLoggedIn).toBe(false);
  });

  it('보내는 동안 버튼을 잠근다', async () => {
    let 끝내기: (value: never) => void = () => {};
    vi.spyOn(authApi, 'login').mockReturnValue(
      new Promise((resolve) => {
        끝내기 = resolve as (value: never) => void;
      }),
    );
    renderForm();

    입력('이메일', 'test@apt.com');
    입력('비밀번호', 'Apt!2345');
    제출();

    await waitFor(() => {
      expect(screen.getByText('처리 중...')).toBeTruthy();
    });

    끝내기({ accessToken: 'a', refreshToken: 'r', user } as never);
    await screen.findByText('홈 화면');
  });
});
