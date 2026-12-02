import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosInstance from '../axiosInstance';
import { login, logout, signup, withdraw } from '../auth';
import type { SignupRequest, UserResponse } from '../../types/auth';

// 이 함수들은 "어느 주소로 무엇을 보내는가" 가 전부임
// 그래서 axios 를 가로채서 경로와 본문만 확인함. 응답은 그대로 돌려주는지만 봄
const user: UserResponse = {
  id: 1,
  nickname: '나눔이',
  aptName: '행복아파트',
  dong: '101',
  ho: '1203',
  role: 'USER',
};

function mockPost(data: unknown) {
  return vi.spyOn(axiosInstance, 'post').mockResolvedValue({ data });
}

describe('인증 API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('회원가입은 /auth/signup 으로 입력을 그대로 보낸다', async () => {
    const post = mockPost({ message: '가입이 완료되었습니다.', user });
    const payload: SignupRequest = {
      email: 'test@apt.com',
      password: 'Apt!2345',
      nickname: '나눔이',
      aptName: '행복아파트',
      agreements: [
        { key: 'service', version: '시행일자 2026년 8월', agreed: true },
      ],
    };

    const result = await signup(payload);

    expect(post).toHaveBeenCalledWith('/auth/signup', payload);
    expect(result.user.nickname).toBe('나눔이');
  });

  it('로그인은 /auth/login 으로 이메일과 비밀번호를 보낸다', async () => {
    const post = mockPost({
      accessToken: 'access',
      refreshToken: 'refresh',
      user,
    });

    const result = await login({ email: 'test@apt.com', password: 'Apt!2345' });

    expect(post).toHaveBeenCalledWith('/auth/login', {
      email: 'test@apt.com',
      password: 'Apt!2345',
    });
    expect(result.accessToken).toBe('access');
    expect(result.refreshToken).toBe('refresh');
  });

  // 리프레시 토큰을 같이 보내면 그 기기만 로그아웃함
  it('로그아웃에 리프레시 토큰을 주면 본문에 담아 보낸다', async () => {
    const post = mockPost({ message: '로그아웃되었습니다.' });

    await logout('폰-토큰');

    expect(post).toHaveBeenCalledWith('/auth/logout', {
      refreshToken: '폰-토큰',
    });
  });

  // 안 보내면 서버가 이 계정의 모든 기기를 로그아웃함
  // null 을 그대로 보내면 서버의 "비었는가" 판단이 달라질 수 있어 undefined 로 바꿔 보냄
  it('로그아웃에 토큰이 없으면 undefined 로 보낸다', async () => {
    const post = mockPost({ message: '로그아웃되었습니다.' });

    await logout(null);
    expect(post).toHaveBeenCalledWith('/auth/logout', {
      refreshToken: undefined,
    });

    await logout();
    expect(post).toHaveBeenLastCalledWith('/auth/logout', {
      refreshToken: undefined,
    });
  });

  it('탈퇴는 /auth/withdrawal 로 비밀번호와 사유를 보낸다', async () => {
    const post = mockPost({
      message: '탈퇴되었습니다.',
      withdrawnAt: '2026-11-30T12:00:00',
    });

    const result = await withdraw({
      password: 'Apt!2345',
      reason: '이사 예정',
    });

    expect(post).toHaveBeenCalledWith('/auth/withdrawal', {
      password: 'Apt!2345',
      reason: '이사 예정',
    });
    expect(result.withdrawnAt).toBe('2026-11-30T12:00:00');
  });
});
