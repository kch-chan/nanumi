import axios from 'axios';
import type { ErrorResponse } from '../types/auth';

// axios 에러에서 백엔드가 내려준 message(ErrorResponse)를 꺼냄
export function getErrorMessage(
  error: unknown,
  fallback = '요청 처리 중 오류가 발생했습니다.',
): string {
  if (axios.isAxiosError<ErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

// 나누미 전용 실패 코드(NME + 숫자 4자리)를 꺼냄
//
// 상황별로 화면을 다르게 그려야 할 때는 이걸 씀.
// status 로 나누면 한 값을 여러 상황이 나눠 써서 구분이 안 됨
// (409 는 이메일 중복 NME2001 과 닉네임 중복 NME2002 둘 다, 401 은 비밀번호 불일치 NME3001 과
//  토큰 문제 NME7001·NME7002 둘 다임)
//
// 응답 자체가 없거나(네트워크 끊김) 우리 서버가 만든 본문이 아니면 null 임.
// 프록시·로드밸런서가 끼어들어 HTML 을 돌려주는 경우가 있어서 문자열인지도 확인함
export function getErrorCode(error: unknown): string | null {
  if (axios.isAxiosError<ErrorResponse>(error)) {
    const code = error.response?.data?.code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

// HTTP 상태 코드를 꺼냄. 네트워크가 끊겨 응답 자체가 없으면 null 임
// 우리 서버를 거치지 않은 응답(게이트웨이의 502 등)처럼 code 가 없는 경우에 씀
export function getErrorStatus(error: unknown): number | null {
  if (axios.isAxiosError(error)) {
    return error.response?.status ?? null;
  }
  return null;
}
