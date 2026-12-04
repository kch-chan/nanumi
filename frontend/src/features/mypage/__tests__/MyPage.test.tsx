import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../../api/auth';
import { useAuthStore } from '../../../stores/authStore';
import { resetScrollLock } from '../../../utils/scrollLock';
import type { UserResponse } from '../../../types/auth';
import MyPage from '../MyPage';

const user: UserResponse = {
  id: 1,
  nickname: '나눔이',
  aptName: '행복아파트',
  dong: '101',
  ho: '1203',
  role: 'USER',
};

// 탈퇴에 성공하면 홈으로 보내므로, 홈 자리에 표식을 둬서 이동했는지 본다
function renderMyPage() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/mypage']}>
        <Routes>
          <Route path="/mypage" element={<MyPage />} />
          <Route path="/" element={<p>홈 화면</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const 로그인 = (덮어쓰기: Partial<UserResponse> = {}) =>
  useAuthStore.getState().setAuth({
    accessToken: 'a',
    refreshToken: 'r',
    user: { ...user, ...덮어쓰기 },
  });

const 비밀번호입력 = (값: string) =>
  fireEvent.change(screen.getByLabelText('비밀번호 확인'), {
    target: { value: 값 },
  });

describe('MyPage', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
    resetScrollLock();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    resetScrollLock();
  });

  describe('비로그인', () => {
    it('회원 정보를 그리지 않고 로그인으로 보낸다', () => {
      renderMyPage();

      expect(screen.getByText('로그인이 필요한 페이지입니다.')).toBeTruthy();
      expect(
        screen
          .getByRole('link', { name: '로그인하러 가기' })
          .getAttribute('href'),
      ).toBe('/login');
      expect(screen.queryByText('내 정보')).toBeNull();
      expect(screen.queryByText('회원 탈퇴')).toBeNull();
    });
  });

  describe('로그인', () => {
    it('가입할 때 넣은 정보를 보여 준다', () => {
      로그인();
      renderMyPage();

      expect(screen.getByText('나눔이')).toBeTruthy();
      expect(screen.getByText('행복아파트')).toBeTruthy();
      expect(screen.getByText('101')).toBeTruthy();
      expect(screen.getByText('1203')).toBeTruthy();
    });

    // 비워 두고 가입하면 서버에 null 로 들어감. 그대로 그리면 빈칸이 되어 버림
    it('동·호가 비어 있으면 "-" 로 보여 준다', () => {
      로그인({ dong: null, ho: null });
      renderMyPage();

      expect(screen.getAllByText('-')).toHaveLength(2);
    });

    it('비밀번호를 넣기 전에는 탈퇴 버튼이 잠겨 있다', () => {
      로그인();
      renderMyPage();

      const button = screen.getByRole('button', {
        name: '회원 탈퇴',
      }) as HTMLButtonElement;
      expect(button.disabled).toBe(true);

      비밀번호입력('Apt!2345');
      expect(button.disabled).toBe(false);
    });

    // 되돌릴 수 없는 처리라 한 번 더 묻는다
    it('탈퇴 버튼을 누르면 바로 탈퇴하지 않고 확인 모달을 연다', () => {
      const withdraw = vi.spyOn(authApi, 'withdraw');
      로그인();
      renderMyPage();

      비밀번호입력('Apt!2345');
      fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }));

      expect(screen.getByText('정말 탈퇴하시겠어요?')).toBeTruthy();
      expect(
        screen.getByText('탈퇴한 계정은 되돌릴 수 없습니다. 계속하시겠습니까?'),
      ).toBeTruthy();
      expect(withdraw).not.toHaveBeenCalled();
    });

    it('모달에서 취소하면 탈퇴하지 않는다', () => {
      const withdraw = vi.spyOn(authApi, 'withdraw');
      로그인();
      renderMyPage();

      비밀번호입력('Apt!2345');
      fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }));
      fireEvent.click(screen.getByRole('button', { name: '취소' }));

      expect(screen.queryByText('정말 탈퇴하시겠어요?')).toBeNull();
      expect(withdraw).not.toHaveBeenCalled();
      expect(useAuthStore.getState().isLoggedIn).toBe(true);
    });

    it('모달을 닫기(×)로 닫아도 탈퇴하지 않는다', () => {
      const withdraw = vi.spyOn(authApi, 'withdraw');
      로그인();
      renderMyPage();

      비밀번호입력('Apt!2345');
      fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }));
      fireEvent.click(screen.getByRole('button', { name: '닫기' }));

      expect(screen.queryByText('정말 탈퇴하시겠어요?')).toBeNull();
      expect(withdraw).not.toHaveBeenCalled();
    });

    it('탈퇴하면 로그인 정보를 지우고 홈으로 간다', async () => {
      const withdraw = vi.spyOn(authApi, 'withdraw').mockResolvedValue({
        code: 'NMS6001',
        message: '탈퇴되었습니다.',
        withdrawnAt: '2026-11-30T12:00:00',
      });
      로그인();
      renderMyPage();

      비밀번호입력('Apt!2345');
      fireEvent.change(screen.getByLabelText('탈퇴 사유 (선택)'), {
        target: { value: '이사 예정' },
      });
      fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }));
      fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }));

      expect(await screen.findByText('홈 화면')).toBeTruthy();
      // react-query 가 mutationFn 에 두 번째 인자(context)를 함께 넘기므로 첫 인자만 본다
      expect(withdraw.mock.calls[0][0]).toEqual({
        password: 'Apt!2345',
        reason: '이사 예정',
      });
      expect(useAuthStore.getState().isLoggedIn).toBe(false);
    });

    it('탈퇴 사유를 비우면 보내지 않는다', async () => {
      const withdraw = vi.spyOn(authApi, 'withdraw').mockResolvedValue({
        code: 'NMS6001',
        message: '탈퇴되었습니다.',
        withdrawnAt: '2026-11-30T12:00:00',
      });
      로그인();
      renderMyPage();

      비밀번호입력('Apt!2345');
      fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }));
      fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }));

      await screen.findByText('홈 화면');
      expect(withdraw.mock.calls[0][0]).toEqual({
        password: 'Apt!2345',
        reason: undefined,
      });
    });

    it('비밀번호가 틀리면 문구를 띄우고 탈퇴되지 않는다', async () => {
      vi.spyOn(authApi, 'withdraw').mockRejectedValue(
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
      로그인();
      renderMyPage();

      비밀번호입력('틀린비번!1');
      fireEvent.click(screen.getByRole('button', { name: '회원 탈퇴' }));
      fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }));

      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toBe(
        '이메일 또는 비밀번호가 올바르지 않습니다.',
      );
      expect(useAuthStore.getState().isLoggedIn).toBe(true);
      expect(screen.queryByText('홈 화면')).toBeNull();
    });
  });
});
