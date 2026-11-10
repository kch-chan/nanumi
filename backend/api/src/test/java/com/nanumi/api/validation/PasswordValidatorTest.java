package com.nanumi.api.validation;

import static org.assertj.core.api.Assertions.assertThat;

import com.nanumi.api.validation.annotation.ValidPassword;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// Bean Validation 만 띄워서 확인함. 스프링도 DB 도 필요 없음
@DisplayName("비밀번호 형식 검사")
class PasswordValidatorTest {

  private static final String LENGTH_MESSAGE = "비밀번호는 8~20자여야 합니다.";
  private static final String COMPOSITION_MESSAGE = "비밀번호는 영문, 숫자, 특수문자를 각각 1자 이상 포함해야 합니다.";

  private static ValidatorFactory factory;
  private static Validator validator;

  @BeforeAll
  static void setUp() {
    factory = Validation.buildDefaultValidatorFactory();
    validator = factory.getValidator();
  }

  @AfterAll
  static void tearDown() {
    factory.close();
  }

  private record Form(@ValidPassword String password) {}

  private Set<String> messagesOf(String password) {
    return validator.validate(new Form(password)).stream()
        .map(ConstraintViolation::getMessage)
        .collect(Collectors.toSet());
  }

  @Test
  @DisplayName("규칙을 다 지키면 통과함")
  void 올바른_비밀번호는_통과함() {
    assertThat(messagesOf("Ab3!efgh")).isEmpty();
  }

  @Test
  @DisplayName("8자보다 짧으면 길이를 알려 줌")
  void 너무_짧으면_알려_줌() {
    assertThat(messagesOf("Ab3!efg")).containsExactly(LENGTH_MESSAGE);
  }

  // 상한을 넘겨도 걸러야 함. 상한이 없으면 긴 문자열로 PBKDF2 를 돌리게 할 수 있음
  @Test
  @DisplayName("20자를 넘으면 길이를 알려 줌")
  void 너무_길면_알려_줌() {
    assertThat(messagesOf("Ab3!" + "a".repeat(17))).containsExactly(LENGTH_MESSAGE);
  }

  @Test
  @DisplayName("딱 20자는 통과함")
  void 상한_길이는_통과함() {
    assertThat(messagesOf("Ab3!" + "a".repeat(16))).isEmpty();
  }

  @Test
  @DisplayName("영문·숫자·특수문자 중 하나라도 빠지면 알려 줌")
  void 구성이_부족하면_알려_줌() {
    assertThat(messagesOf("abcdefgh!")).containsExactly(COMPOSITION_MESSAGE);
  }

  // 입력기(IME)나 자동완성에 따라 글자가 달라질 수 있어서 한글·공백은 막음
  @Test
  @DisplayName("한글이 섞이면 알려 줌")
  void 한글은_막음() {
    assertThat(messagesOf("나눔이1234!")).containsExactly("비밀번호에는 영문, 숫자, 특수문자만 사용할 수 있습니다.");
  }

  // 비어 있는 경우까지 이 검증기가 직접 알려 주므로 @NotBlank 를 따로 붙이지 않았음
  // (SignupRequest 주석 참고). 그래서 여기서 빈 값 메시지가 나와야 함
  @Test
  @DisplayName("비어 있으면 입력해 달라고 알려 줌")
  void 빈_값은_막음() {
    assertThat(messagesOf("")).containsExactly("비밀번호를 입력해 주세요.");
    assertThat(messagesOf(null)).containsExactly("비밀번호를 입력해 주세요.");
  }

  // 공백은 출력 가능한 ASCII 라서 아래 ASCII 검사에 걸리지 않으므로 따로 본다
  @Test
  @DisplayName("공백이 섞이면 알려 줌")
  void 공백은_막음() {
    assertThat(messagesOf("Ab3! efgh")).containsExactly("비밀번호에는 공백을 포함할 수 없습니다.");
    assertThat(messagesOf("  Ab3!efgh")).containsExactly("비밀번호에는 공백을 포함할 수 없습니다.");
  }

  // 아래 둘은 "구성이 부족하면 막는다" 를 종류별로 쪼갠 것임
  // 검사가 영문 -> 숫자 -> 특수문자 순서로 단축 평가(short-circuit)되므로,
  // 하나만 빠진 입력을 각각 넣어 봐야 세 검사 모두가 실제로 도는 것이 확인됨
  @Test
  @DisplayName("영문이 하나도 없으면 알려 줌")
  void 영문이_없으면_알려_줌() {
    assertThat(messagesOf("12345678!")).containsExactly(COMPOSITION_MESSAGE);
  }

  @Test
  @DisplayName("특수문자가 하나도 없으면 알려 줌")
  void 특수문자가_없으면_알려_줌() {
    assertThat(messagesOf("Abcdefg1")).containsExactly(COMPOSITION_MESSAGE);
  }
}
