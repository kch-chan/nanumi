import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { getErrorCode, getErrorMessage, getErrorStatus } from '../errorMessage';

// 백엔드가 내려주는 오류 응답 모양을 흉내 냄
const axiosErrorWith = (data: unknown, status = 400) => {
  const error = new AxiosError('요청 실패');
  error.response = {
    data,
    status,
    statusText: '',
    headers: new AxiosHeaders(),
    config: { headers: new AxiosHeaders() },
  };
  return error;
};

describe('getErrorMessage', () => {
  it('서버가 내려준 message 를 꺼낸다', () => {
    const error = axiosErrorWith(
      { status: 409, message: '이미 사용 중인 이메일입니다.' },
      409,
    );

    expect(getErrorMessage(error)).toBe('이미 사용 중인 이메일입니다.');
  });

  // 서버 형식이 갈리면(예: 스프링 기본 ProblemDetail) message 가 없을 수 있음
  it('message 가 없으면 기본 문구를 쓴다', () => {
    const error = axiosErrorWith({ title: 'Bad Request', detail: '어쩌고' });

    expect(getErrorMessage(error)).toBe('요청 처리 중 오류가 발생했습니다.');
  });

  it('응답 자체가 없으면(네트워크 끊김) 기본 문구를 쓴다', () => {
    expect(getErrorMessage(new AxiosError('Network Error'))).toBe(
      '요청 처리 중 오류가 발생했습니다.',
    );
  });

  it('axios 오류가 아니면 기본 문구를 쓴다', () => {
    expect(getErrorMessage(new Error('그냥 오류'))).toBe(
      '요청 처리 중 오류가 발생했습니다.',
    );
    expect(getErrorMessage(null)).toBe('요청 처리 중 오류가 발생했습니다.');
    expect(getErrorMessage('문자열')).toBe('요청 처리 중 오류가 발생했습니다.');
  });

  it('화면마다 다른 기본 문구를 줄 수 있다', () => {
    expect(getErrorMessage(new Error('x'), '로그인에 실패했습니다.')).toBe(
      '로그인에 실패했습니다.',
    );
  });
});

// 화면 분기는 code 로 함. 한 상태를 여러 상황이 나눠 쓰기 때문에 status 로는 구분이 안 됨
describe('getErrorCode', () => {
  it('서버가 내려준 code 를 꺼낸다', () => {
    const error = axiosErrorWith(
      { status: 409, code: 'NME2002', message: '이미 사용 중인 닉네임입니다.' },
      409,
    );

    expect(getErrorCode(error)).toBe('NME2002');
  });

  // 같은 409 안에서 이메일 중복과 닉네임 중복이 갈림. status 만으로는 못 가름
  it('같은 상태라도 code 로 상황을 가른다', () => {
    const 이메일 = axiosErrorWith(
      { status: 409, code: 'NME2001', message: '이미 사용 중인 이메일입니다.' },
      409,
    );
    const 닉네임 = axiosErrorWith(
      { status: 409, code: 'NME2002', message: '이미 사용 중인 닉네임입니다.' },
      409,
    );

    expect(getErrorStatus(이메일)).toBe(getErrorStatus(닉네임));
    expect(getErrorCode(이메일)).not.toBe(getErrorCode(닉네임));
  });

  // 프록시·게이트웨이가 끼어들면 우리 형식이 아닌 본문이 올 수 있음
  it('우리 형식이 아닌 본문이면 null 이다', () => {
    expect(
      getErrorCode(axiosErrorWith({ title: 'Bad Gateway' }, 502)),
    ).toBeNull();
    expect(getErrorCode(axiosErrorWith('<html>오류</html>', 502))).toBeNull();
  });

  // code 자리에 숫자나 객체가 와도 문자열로 믿고 쓰면 화면 분기가 조용히 틀어짐
  it('code 가 문자열이 아니면 null 이다', () => {
    expect(
      getErrorCode(axiosErrorWith({ status: 400, code: 1002 })),
    ).toBeNull();
  });

  it('응답 자체가 없으면(네트워크 끊김) null 이다', () => {
    expect(getErrorCode(new AxiosError('Network Error'))).toBeNull();
  });

  it('axios 오류가 아니면 null 이다', () => {
    expect(getErrorCode(new Error('그냥 오류'))).toBeNull();
    expect(getErrorCode(null)).toBeNull();
    expect(getErrorCode('문자열')).toBeNull();
  });
});

// status 는 우리 서버를 거치지 않은 응답처럼 code 가 없는 경우에 봄
describe('getErrorStatus', () => {
  it('응답의 상태 코드를 꺼낸다', () => {
    expect(
      getErrorStatus(axiosErrorWith({ status: 429, message: '초과' }, 429)),
    ).toBe(429);
    expect(
      getErrorStatus(axiosErrorWith({ status: 401, message: '불일치' }, 401)),
    ).toBe(401);
  });

  it('응답 자체가 없으면(네트워크 끊김) null 이다', () => {
    expect(getErrorStatus(new AxiosError('Network Error'))).toBeNull();
  });

  it('axios 오류가 아니면 null 이다', () => {
    expect(getErrorStatus(new Error('그냥 오류'))).toBeNull();
    expect(getErrorStatus(null)).toBeNull();
    expect(getErrorStatus('문자열')).toBeNull();
  });
});
