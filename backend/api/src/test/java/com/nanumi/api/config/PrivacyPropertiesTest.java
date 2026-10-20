package com.nanumi.api.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@DisplayName("개인정보 보유 기한 설정값")
class PrivacyPropertiesTest {

  // 이 값은 화면에 보여 주는 약관과 같아야 함
  //
  // frontend/src/constants/terms.ts 의 개인정보 수집·이용 동의에 "회원 탈퇴 후 30일까지 보유한 뒤
  // 파기한다" 고 적어 두었음. 한쪽만 고치면 적어 둔 것과 실제 동작이 달라지는데, 그건 기능 결함이
  // 아니라 약관 위반이 됨. 그래서 기본값을 테스트로 못 박아 두고, 바꿀 때 약관도 함께 보게 함
  @Test
  @DisplayName("보유 기한의 기본값은 30일임")
  void 기본값() {
    assertThat(new PrivacyProperties().getWithdrawnRetentionDays()).isEqualTo(30);
  }

  @Test
  @DisplayName("설정으로 값을 덮어쓸 수 있음")
  void 값_덮어쓰기() {
    PrivacyProperties properties = new PrivacyProperties();

    properties.setWithdrawnRetentionDays(7);

    assertThat(properties.getWithdrawnRetentionDays()).isEqualTo(7);
  }

  // WithdrawnDataPurgeService 는 now.minusDays(이 값) 을 기준 시각으로 쓴다.
  // 0 이면 탈퇴한 사람이 즉시 파기 대상이 되고, 음수면 기준 시각이 미래가 되어
  // 탈퇴한 모든 회원이 한 번에 파기된다. 되돌릴 수 없는 삭제이므로 값을 받는 자리에서 막는다
  @ParameterizedTest
  @ValueSource(ints = {0, -1, -30})
  @DisplayName("보유 기한이 1 보다 작으면 기동을 막음")
  void 기한이_1_미만이면_기동_거부(int days) {
    PrivacyProperties properties = new PrivacyProperties();
    properties.setWithdrawnRetentionDays(days);

    assertThatThrownBy(properties::valueCheck)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("1 이상이어야 함");
  }

  @Test
  @DisplayName("기본값 30일은 통과함")
  void 기본값은_통과() {
    assertThatCode(new PrivacyProperties()::valueCheck).doesNotThrowAnyException();
  }
}
