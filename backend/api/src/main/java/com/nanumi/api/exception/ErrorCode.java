package com.nanumi.api.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;

// 상황마다 HTTP 상태 · 나누미 코드 · 회원에게 보여 줄 문구를 한자리에 모아 둠
//
// 상태와 코드를 둘 다 들고 있는 이유
//  - HTTP 상태는 전송 규약에서 정한 뜻임. 캐시 · 프록시 · 브라우저와 axios 가 보는 값이라
//    나누미 사정으로 바꿀 수 없음. 그래서 "무엇이 잘못됐는지" 를 자세히 담을 수 없음
//  - 같은 409 라도 이메일이 겹친 것과 닉네임이 겹친 것은 화면에서 다르게 다뤄야 함.
//    상태 하나로는 가릴 수 없어서 화면이 message 문자열을 비교하게 되는데,
//    그러면 문구를 고치는 순간 분기가 조용히 깨짐
//  - 그래서 나누미 안에서만 통하는 코드를 따로 둠. 화면은 code 로 분기하고 message 는 그리기만 함
//
// 코드 규칙은 NM + E(실패) + 구분 1자리 + 일련 3자리임
// 구분은 유스케이스 번호와 맞춤
//   1 공통 / 2 회원가입(UC101) / 3 로그인(UC102) / 4 로그아웃(UC103)
//   5 내 정보(UC104) / 6 탈퇴(UC105) / 7 세션·토큰(UC106)
// 한 번 쓴 코드의 뜻은 바꾸지 않음. 쓰지 않게 되면 번호를 비워 둔 채 폐기함
@Getter
public enum ErrorCode {

  // ── 공통(1xxx) ─────────────────────────────────────────────
  // 요청 자체가 잘못된 경우임. 본문 JSON 이 깨졌거나 형식이 맞지 않음
  INVALID_REQUEST(HttpStatus.BAD_REQUEST, "NME1001", "요청 형식이 올바르지 않습니다."),

  // @Valid 가 걸러 낸 입력임
  // 실제로 내려가는 문구는 어느 칸이 왜 틀렸는지를 모은 것이라 아래 message 는 쓰이지 않음.
  // 그래도 코드가 있어야 화면이 "입력이 틀렸다" 를 문구 비교 없이 알 수 있음
  VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "NME1002", "입력값이 올바르지 않습니다."),

  // 아래 셋은 스프링이 먼저 걸러 내는 상황임. 응답 모양을 나머지와 맞추려고 코드로 들고 있음
  RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "NME1003", "요청한 경로를 찾을 수 없습니다."),
  METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED, "NME1004", "지원하지 않는 요청 방식입니다."),
  UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "NME1005", "지원하지 않는 형식입니다."),

  USER_NOT_FOUND(HttpStatus.NOT_FOUND, "NME1006", "사용자를 찾을 수 없습니다."),
  ACCESS_DENIED(HttpStatus.FORBIDDEN, "NME1007", "접근 권한이 없습니다."),
  WITHDRAWN_USER(HttpStatus.FORBIDDEN, "NME1008", "이미 탈퇴한 계정입니다."),

  // 미처 잡지 못한 예외임. 원인은 로그에만 남기고 회원에게는 알리지 않음
  INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "NME1999", "요청을 처리하지 못했습니다."),

  // ── 회원가입(2xxx) ─────────────────────────────────────────
  DUPLICATE_EMAIL(HttpStatus.CONFLICT, "NME2001", "이미 사용 중인 이메일입니다."),
  DUPLICATE_NICKNAME(HttpStatus.CONFLICT, "NME2002", "이미 사용 중인 닉네임입니다."),

  // 어느 값이 겹쳤는지 알아내지 못했을 때 쓰는 기본값임
  DUPLICATE_RESOURCE(HttpStatus.CONFLICT, "NME2003", "이미 등록된 정보입니다."),

  // 필수 약관에 동의하지 않은 채로 가입을 시도한 경우임
  // 화면에서는 "다음" 버튼이 막혀 있지만 그 버튼은 막는 장치가 아님.
  // 개발자 도구로 지울 수 있고 API 를 직접 부르면 거치지도 않으므로 서버가 다시 확인함
  TERMS_NOT_AGREED(HttpStatus.BAD_REQUEST, "NME2004", "필수 약관에 동의해야 가입할 수 있습니다."),

  SIGNUP_ATTEMPT_EXCEEDED(
      HttpStatus.TOO_MANY_REQUESTS, "NME2005", "가입 시도 횟수를 초과했습니다. 잠시 후 다시 시도해 주세요."),

  // ── 로그인(3xxx) ───────────────────────────────────────────
  // 탈퇴(UC105)의 비밀번호 재확인도 같은 뜻이라 이 둘을 함께 씀
  INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "NME3001", "이메일 또는 비밀번호가 올바르지 않습니다."),

  // 로그인 무차별 대입을 막을 때 씀. 남은 시간은 알려 주지 않음
  LOGIN_ATTEMPT_EXCEEDED(
      HttpStatus.TOO_MANY_REQUESTS, "NME3002", "로그인 시도 횟수를 초과했습니다. 잠시 후 다시 시도해 주세요."),

  // ── 세션·토큰(7xxx) ────────────────────────────────────────
  INVALID_TOKEN(HttpStatus.UNAUTHORIZED, "NME7001", "유효하지 않은 토큰입니다."),
  EXPIRED_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED, "NME7002", "만료된 리프레시 토큰입니다.");

  private final HttpStatus status;
  private final String code;
  private final String message;

  ErrorCode(HttpStatus status, String code, String message) {
    this.status = status;
    this.code = code;
    this.message = message;
  }

  // 스프링이 먼저 만들어 낸 예외를 우리 코드로 옮겨 담음
  //
  // 이런 예외는 CustomException 을 거치지 않아 ErrorCode 가 없는 채로 올라옴.
  // 그대로 내보내면 그 응답만 code 가 빠져서 화면이 "code 는 항상 있다" 를 믿을 수 없게 됨
  public static ErrorCode ofStatus(HttpStatusCode statusCode) {
    if (statusCode.value() == HttpStatus.NOT_FOUND.value()) {
      return RESOURCE_NOT_FOUND;
    }
    if (statusCode.value() == HttpStatus.METHOD_NOT_ALLOWED.value()) {
      return METHOD_NOT_ALLOWED;
    }
    if (statusCode.value() == HttpStatus.UNSUPPORTED_MEDIA_TYPE.value()) {
      return UNSUPPORTED_MEDIA_TYPE;
    }
    return statusCode.is5xxServerError() ? INTERNAL_ERROR : INVALID_REQUEST;
  }
}
