package com.nanumi.api.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

@DisplayName("CORS 설정값")
class CorsPropertiesTest {

  // 목록을 비워 두면 어떤 출처도 허용하지 않음
  // 설정을 빠뜨렸을 때 아무 데서나 부를 수 있게 열리면 안 되므로 기본값이 빈 목록이어야 함
  @Test
  @DisplayName("허용 출처의 기본값은 빈 목록임")
  void 출처_기본값() {
    assertThat(new CorsProperties().getAllowedOrigins()).isEmpty();
  }

  @Test
  @DisplayName("기본 허용 메서드에 필요한 것들이 들어 있음")
  void 메서드_기본값() {
    assertThat(new CorsProperties().getAllowedMethods())
        .containsExactlyInAnyOrder("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
  }

  @Test
  @DisplayName("기본 허용 헤더는 Authorization 과 Content-Type 뿐임")
  void 헤더_기본값() {
    assertThat(new CorsProperties().getAllowedHeaders())
        .containsExactlyInAnyOrder("Authorization", "Content-Type");
  }

  // 토큰을 헤더로 실어 보내므로 쿠키를 주고받을 일이 없음
  // 켜 두면 출처를 * 로 열 수 없게 되고, 쿠키가 자동으로 실려 CSRF 위험이 생김
  @Test
  @DisplayName("자격 증명 전송은 꺼져 있음")
  void 자격_증명_기본값() {
    assertThat(new CorsProperties().isAllowCredentials()).isFalse();
  }

  @Test
  @DisplayName("사전 요청 캐시 시간의 기본값은 1시간임")
  void 캐시_기본값() {
    assertThat(new CorsProperties().getMaxAge()).isEqualTo(3600L);
  }

  @Test
  @DisplayName("설정으로 값을 덮어쓸 수 있음")
  void 값_덮어쓰기() {
    CorsProperties properties = new CorsProperties();

    properties.setAllowedOrigins(List.of("https://nanumi.com"));
    properties.setMaxAge(60L);

    assertThat(properties.getAllowedOrigins()).containsExactly("https://nanumi.com");
    assertThat(properties.getMaxAge()).isEqualTo(60L);
  }

  // 운영에서 CORS_ALLOWED_ORIGINS 를 빠뜨리면 기동은 성공하고 프런트 요청만 전부 막힌다.
  // 원인이 서버 로그가 아니라 브라우저 콘솔에만 나타나므로 값을 받는 자리에서 막는다
  @Test
  @DisplayName("허용 출처가 비어 있으면 기동을 막음")
  void 빈_목록은_기동_거부() {
    CorsProperties properties = new CorsProperties();

    assertThatThrownBy(properties::valueCheck)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("CORS_ALLOWED_ORIGINS");
  }

  @Test
  @DisplayName("빈 항목이 섞여 있으면 기동을 막음")
  void 빈_항목은_기동_거부() {
    CorsProperties properties = new CorsProperties();
    properties.setAllowedOrigins(List.of("https://nanumi.com", "  "));

    assertThatThrownBy(properties::valueCheck)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("빈 항목");
  }

  // @ConfigurationProperties 는 환경 변수가 없어도 예외를 던지지 않고
  // "${CORS_ALLOWED_ORIGINS}" 라는 글자를 그대로 값으로 넣는다
  @Test
  @DisplayName("치환되지 않은 자리표시자가 오면 기동을 막음")
  void 자리표시자는_기동_거부() {
    CorsProperties properties = new CorsProperties();
    properties.setAllowedOrigins(List.of("${CORS_ALLOWED_ORIGINS}"));

    assertThatThrownBy(properties::valueCheck)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("치환되지 않은");
  }

  @Test
  @DisplayName("정상 출처는 통과함")
  void 정상_출처는_통과() {
    CorsProperties properties = new CorsProperties();
    properties.setAllowedOrigins(List.of("https://nanumi-neon.vercel.app"));

    assertThatCode(properties::valueCheck).doesNotThrowAnyException();
  }

  // @ConfigurationProperties 는 설정 키가 아예 없으면 목록 자체를 null 로 남겨 둔다.
  // 빈 목록만 보고 있으면 이 경우가 그대로 통과해서, 쓰는 자리에서 NPE 로 터짐
  @Test
  @DisplayName("허용 출처가 null 이면 기동을 막음")
  void null_목록은_기동_거부() {
    CorsProperties properties = new CorsProperties();
    properties.setAllowedOrigins(null);

    assertThatThrownBy(properties::valueCheck)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("CORS_ALLOWED_ORIGINS");
  }

  // 목록 안의 null 임. YAML 에 "- " 만 적으면 이렇게 들어옴
  @Test
  @DisplayName("목록 안에 null 항목이 섞여 있으면 기동을 막음")
  void null_항목은_기동_거부() {
    CorsProperties properties = new CorsProperties();
    properties.setAllowedOrigins(Arrays.asList("https://nanumi.com", null));

    assertThatThrownBy(properties::valueCheck)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("빈 항목");
  }
}
