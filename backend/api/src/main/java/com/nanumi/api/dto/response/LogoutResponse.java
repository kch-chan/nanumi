package com.nanumi.api.dto.response;

public record LogoutResponse(String code, String message) {
  public static LogoutResponse of() {
    return new LogoutResponse(SuccessCode.LOGOUT.getCode(), SuccessCode.LOGOUT.getMessage());
  }
}
