package com.nanumi.api.dto.response;

import com.nanumi.api.exception.ErrorCode;

// 실패 응답의 모양임
//
// status 는 전송 규약(HTTP)의 값이고 code 는 나누미 안에서만 통하는 값임
// 둘을 함께 내려주는 이유는 ErrorCode 의 주석 참고
//
// 이 모양을 바꾸면 아래도 같이 고쳐야 함
//  - frontend/src/types/auth.ts 의 ErrorResponse
//  - SecurityConfig.writeError (필터 단계라 이 record 를 거치지 않고 JSON 을 직접 씀)
//  - docs/api-spec.md
public record ErrorResponse(int status, String code, String message) {

  public static ErrorResponse of(ErrorCode errorCode) {
    return new ErrorResponse(
        errorCode.getStatus().value(), errorCode.getCode(), errorCode.getMessage());
  }

  // 실제로 나가는 HTTP 상태를 그대로 담고 코드·문구만 ErrorCode 에서 가져옴
  //
  // ErrorCode.ofStatus 로 옮겨 담을 때 쓰는데, 거기서 고른 ErrorCode 의 상태를 쓰면
  // 406 처럼 짝이 없는 상태가 왔을 때 본문에는 400 이, 헤더에는 406 이 실려서 둘이 어긋남
  public static ErrorResponse of(int status, ErrorCode errorCode) {
    return new ErrorResponse(status, errorCode.getCode(), errorCode.getMessage());
  }

  // 코드는 그대로 두고 문구만 바꿔 담음
  // 검증 실패처럼 "왜 틀렸는지" 가 칸마다 달라서 ErrorCode 의 문구를 쓸 수 없을 때 씀
  public static ErrorResponse of(ErrorCode errorCode, String message) {
    return new ErrorResponse(errorCode.getStatus().value(), errorCode.getCode(), message);
  }
}
