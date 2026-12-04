package com.nanumi.api.dto.response;

public record SignupResponse(String code, String message, UserResponse user) {
  public static SignupResponse of(UserResponse user) {
    return new SignupResponse(SuccessCode.SIGNUP.getCode(), SuccessCode.SIGNUP.getMessage(), user);
  }
}
