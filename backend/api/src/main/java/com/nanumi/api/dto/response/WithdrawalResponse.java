package com.nanumi.api.dto.response;

import java.time.LocalDateTime;

public record WithdrawalResponse(String code, String message, LocalDateTime withdrawnAt) {
  public static WithdrawalResponse of(LocalDateTime withdrawnAt) {
    return new WithdrawalResponse(
        SuccessCode.WITHDRAWAL.getCode(), SuccessCode.WITHDRAWAL.getMessage(), withdrawnAt);
  }
}
