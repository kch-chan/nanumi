package com.nanumi.api.security.xss;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import tools.jackson.core.JsonParser;

// 검증기(@SafeText 등)보다 먼저 도는 자리라, 여기서 다듬고 나면 검증기는 깨끗한 값만 보게 됨
@DisplayName("요청 문자열 다듬기")
class SanitizingStringDeserializerTest {

  private final SanitizingStringDeserializer sanitizer = new SanitizingStringDeserializer();

  private String clean(String value) {
    return sanitizer.sanitize(value, "nickname");
  }

  private String cleanPassword(String value) {
    return sanitizer.sanitize(value, "password");
  }

  @Test
  @DisplayName("평범한 값은 그대로 둠")
  void 평범한_값() {
    assertThat(clean("나눔이")).isEqualTo("나눔이");
    assertThat(clean("Happy Apt 101")).isEqualTo("Happy Apt 101");
  }

  @Test
  @DisplayName("null 은 null 로 돌려줌")
  void null_값() {
    assertThat(clean(null)).isNull();
  }

  @Test
  @DisplayName("앞뒤 공백을 떼어 냄")
  void 공백_제거() {
    assertThat(clean("  나눔이  ")).isEqualTo("나눔이");
  }

  // "ａdmin" 처럼 전각 문자로 중복 닉네임 검사를 피해 가는 걸 막음
  @Test
  @DisplayName("전각 문자를 반각으로 맞춤(NFKC)")
  void 전각_정규화() {
    assertThat(clean("ａｄｍｉｎ")).isEqualTo("admin");
    assertThat(clean("１２３")).isEqualTo("123");
  }

  @Test
  @DisplayName("합성된 한글을 한 글자로 맞춤")
  void 한글_정규화() {
    // 'ㄱ' + 'ㅏ' 로 쪼개 적은 '가'
    String decomposed = "가";
    assertThat(clean(decomposed)).isEqualTo("가");
  }

  @Test
  @DisplayName("보이지 않는 문자를 지움")
  void 보이지_않는_문자() {
    assertThat(clean("나눔" + (char) 0x200B + "이")).isEqualTo("나눔이");
    assertThat(clean("나눔" + (char) 0x00AD + "이")).isEqualTo("나눔이");
    assertThat(clean("나눔" + (char) 0x202E + "이")).isEqualTo("나눔이");
    assertThat(clean((char) 0xFEFF + "나눔이")).isEqualTo("나눔이");
    assertThat(clean("나눔" + (char) 0x2060 + "이")).isEqualTo("나눔이");
  }

  @Test
  @DisplayName("제어문자를 지움")
  void 제어문자() {
    assertThat(clean("나눔\n이")).isEqualTo("나눔이");
    assertThat(clean("나눔\t이")).isEqualTo("나눔이");
    assertThat(clean("나눔\u0000이")).isEqualTo("나눔이");
  }

  // 비밀번호는 앞뒤 공백까지 그대로 둬야 회원이 정한 값과 어긋나지 않음
  @Test
  @DisplayName("비밀번호 칸은 앞뒤 공백을 남김")
  void 비밀번호는_공백_유지() {
    assertThat(cleanPassword("  Ab3!efgh  ")).isEqualTo("  Ab3!efgh  ");
  }

  @Test
  @DisplayName("비밀번호 칸이라도 보이지 않는 문자는 지움")
  void 비밀번호도_보이지_않는_문자는_제거() {
    assertThat(cleanPassword("Ab3!" + (char) 0x200B + "efgh")).isEqualTo("Ab3!efgh");
  }

  @Test
  @DisplayName("passwordConfirm 처럼 이름에 password 가 들어가면 비밀번호로 봄")
  void 비밀번호_칸_판별() {
    assertThat(sanitizer.sanitize("  값  ", "passwordConfirm")).isEqualTo("  값  ");
    assertThat(sanitizer.sanitize("  값  ", "PASSWORD")).isEqualTo("  값  ");
    assertThat(sanitizer.sanitize("  값  ", "email")).isEqualTo("값");
  }

  @Test
  @DisplayName("칸 이름을 모르면 공백을 떼어 냄")
  void 이름이_없으면_기본_처리() {
    assertThat(sanitizer.sanitize("  값  ", null)).isEqualTo("값");
  }

  // 여기부터는 Jackson 이 부르는 입구(deserialize)를 직접 본다
  //
  // 왜 따로 보는가: 위 테스트들은 sanitize 를 바로 부르므로, 입구에서 값을 꺼내 넘기는
  // 부분은 지나가지 않는다. JSON 에 null 이 오면 Jackson 이 보통 이 역직렬화기를 아예
  // 부르지 않지만, 어떤 경로로든 불렸을 때 null 을 그대로 돌려줘야 한다
  // (빈 문자열로 바꿔 버리면 @NotBlank 메시지가 "입력해 주세요" 가 아닌 다른 것으로 바뀜)
  @Nested
  @DisplayName("Jackson 입구")
  class 입구 {

    private String deserialize(String jsonValue) throws Exception {
      JsonParser parser = mock(JsonParser.class);
      when(parser.getValueAsString()).thenReturn(jsonValue);
      when(parser.currentName()).thenReturn("nickname");

      return sanitizer.deserialize(parser, null);
    }

    @Test
    @DisplayName("JSON 값이 null 이면 null 을 돌려줌")
    void null_이면_null() throws Exception {
      assertThat(deserialize(null)).isNull();
    }

    @Test
    @DisplayName("값이 있으면 다듬어서 돌려줌")
    void 값이_있으면_다듬음() throws Exception {
      assertThat(deserialize("  ａdmin  ")).isEqualTo("admin");
    }
  }
}
