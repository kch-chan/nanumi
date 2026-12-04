// 약관 동의 한 건임. 서버가 이걸 terms_agreements 에 한 줄로 남김
//
// agreed 가 false 인 것도 보내야 함. 선택 약관을 "물어봤고 거부했다" 는 사실 자체가
// 마케팅 발송 여부를 증명하는 기록이 됨
export interface TermsAgreementRequest {
  key: string;
  // 동의한 약관의 판. constants/terms.ts 의 effectiveDate 를 그대로 보냄
  version: string;
  agreed: boolean;
}

export interface SignupRequest {
  email: string;
  password: string;
  nickname: string;
  aptName: string;
  dong?: string;
  ho?: string;
  // 서버가 필수 약관 동의를 다시 확인함. 비어 있으면 400 이 남
  agreements: TermsAgreementRequest[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface WithdrawalRequest {
  password: string;
  reason?: string;
}

export interface UserResponse {
  id: number;
  nickname: string;
  aptName: string;
  dong: string | null;
  ho: string | null;
  role: string;
}

// 성공 응답에도 코드가 실려 나옴(NMS + 숫자 4자리).
// message 는 화면에 그대로 띄우는 문구고, 분기가 필요하면 code 를 봄
export interface SignupResponse {
  code: string;
  message: string;
  user: UserResponse;
}

export interface LoginResponse {
  code: string;
  message: string;
  accessToken: string;
  refreshToken: string;
  user: UserResponse;
}

export interface LogoutResponse {
  code: string;
  message: string;
}

export interface WithdrawalResponse {
  code: string;
  message: string;
  withdrawnAt: string;
}

// 실패 응답임. 서버가 내려주는 칸은 이 셋뿐임
// (backend ErrorResponse.java 는 record (int status, String code, String message) 이고,
//  SecurityConfig.writeError 가 필터 단계에서 쓰는 JSON 도 같은 세 칸임)
//
// code 는 나누미 전용 실패 코드임(NME + 숫자 4자리).
// status 는 여러 상황이 한 값을 나눠 쓰므로(409 가 이메일 중복·닉네임 중복 둘 다)
// 화면 분기는 code 로 하고, status 는 서버가 어떤 상태로 답했는지 볼 때만 씀
// (코드 목록은 docs/api-spec.md 의 "오류 응답" 에 있음)
export interface ErrorResponse {
  status: number;
  code: string;
  message: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

// 토큰 재발급 응답임. 리프레시 토큰도 매번 새로 나옴(회전)
export interface TokenResponse {
  code: string;
  message: string;
  accessToken: string;
  refreshToken: string;
}
