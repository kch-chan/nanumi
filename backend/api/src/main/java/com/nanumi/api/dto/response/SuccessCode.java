package com.nanumi.api.dto.response;

import lombok.Getter;

// 성공 응답에 담는 나누미 코드임
//
// 실패에만 코드를 붙이면 화면은 "오류일 때만" 코드로 분기하고 성공은 다시 추측하게 됨.
// 응답 모양을 한쪽만 바꿔 두면 나중에 성공 응답을 늘릴 때 또 형식이 갈림
//
// 규칙은 ErrorCode 와 같음. NM + S(성공) + 구분 1자리 + 일련 3자리
//   1 공통 / 2 회원가입(UC101) / 3 로그인(UC102) / 4 로그아웃(UC103)
//   5 내 정보(UC104) / 6 탈퇴(UC105) / 7 세션·토큰(UC106)
//
// NMS1001(공통)과 NMS5001(내 정보)은 아직 쓰는 곳이 없어 넣지 않음.
// 쓰지 않는 상수를 미리 늘어놓으면 "있는데 안 쓰는 것" 과 "빠뜨린 것" 을 구별할 수 없음
@Getter
public enum SuccessCode {
  SIGNUP("NMS2001", "회원가입에 성공하였습니다"),
  LOGIN("NMS3001", "로그인에 성공하였습니다"),
  LOGOUT("NMS4001", "로그아웃이 완료되었습니다."),
  WITHDRAWAL("NMS6001", "회원탈퇴가 완료되었습니다."),
  TOKEN_REISSUED("NMS7001", "토큰 재발급에 성공하였습니다");

  private final String code;
  private final String message;

  SuccessCode(String code, String message) {
    this.code = code;
    this.message = message;
  }
}
