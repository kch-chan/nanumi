package com.nanumi.api.dto.response;

public record LoginResponse(
    String code, String message, String accessToken, String refreshToken, UserResponse user) {

  public static LoginResponse of(String accessToken, String refreshToken, UserResponse user) {
    return new LoginResponse(
        SuccessCode.LOGIN.getCode(),
        SuccessCode.LOGIN.getMessage(),
        accessToken,
        refreshToken,
        user);
  }
}
