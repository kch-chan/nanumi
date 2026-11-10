package com.nanumi.api.security.password;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mockStatic;

import java.security.NoSuchAlgorithmException;
import javax.crypto.SecretKeyFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

// 스프링을 띄우지 않고 객체만 만들어서 확인함. DB 도 필요 없음
@DisplayName("비밀번호 인코더")
class NanumiPasswordEncoderTest {

  private NanumiPasswordEncoder encoder;

  @BeforeEach
  void setUp() {
    NanumiPasswordProperties properties = new NanumiPasswordProperties();
    // 테스트는 빨라야 하므로 반복 횟수를 낮춤. 형식과 동작은 그대로임
    properties.setIterations(1000);
    properties.setPepper("test-pepper");
    encoder = new NanumiPasswordEncoder(properties);
  }

  @Test
  @DisplayName("해시한 비밀번호는 원문과 다르고, 다시 검증하면 통과함")
  void 해시하고_검증함() {
    String encoded = encoder.encode("Ab3!efgh");

    assertThat(encoded).isNotEqualTo("Ab3!efgh");
    assertThat(encoder.matches("Ab3!efgh", encoded)).isTrue();
  }

  @Test
  @DisplayName("비밀번호가 다르면 검증에 실패함")
  void 다른_비밀번호는_실패함() {
    String encoded = encoder.encode("Ab3!efgh");

    assertThat(encoder.matches("Ab3!efgi", encoded)).isFalse();
  }

  // salt 가 매번 새로 뽑히므로 같은 비밀번호라도 해시가 달라져야 함
  // 같다면 DB 만 보고 같은 비밀번호를 쓰는 계정을 골라낼 수 있게 됨
  @Test
  @DisplayName("같은 비밀번호라도 해시는 매번 다름")
  void 같은_비밀번호도_해시는_다름() {
    assertThat(encoder.encode("Ab3!efgh")).isNotEqualTo(encoder.encode("Ab3!efgh"));
  }

  @Test
  @DisplayName("해시는 $nanumi$버전$반복횟수$salt$hash 형식임")
  void 정해진_형식으로_만들어짐() {
    String encoded = encoder.encode("Ab3!efgh");

    assertThat(encoded).startsWith("$nanumi$1$1000$");
    assertThat(encoded.chars().filter(c -> c == (int) 0x24).count()).isEqualTo(5);
  }

  // pepper 는 DB 에 저장되지 않고 서버만 가지고 있음
  // 그래서 DB 가 통째로 유출돼도 pepper 를 모르면 대입 공격이 통하지 않아야 함
  @Test
  @DisplayName("pepper 가 다르면 같은 비밀번호라도 검증에 실패함")
  void pepper_가_다르면_실패함() {
    String encoded = encoder.encode("Ab3!efgh");

    NanumiPasswordProperties other = new NanumiPasswordProperties();
    other.setIterations(1000);
    other.setPepper("다른-pepper");

    assertThat(new NanumiPasswordEncoder(other).matches("Ab3!efgh", encoded)).isFalse();
  }

  private NanumiPasswordEncoder encoderWith(int iterations) {
    NanumiPasswordProperties properties = new NanumiPasswordProperties();
    properties.setIterations(iterations);
    properties.setPepper("test-pepper");
    return new NanumiPasswordEncoder(properties);
  }

  @Nested
  @DisplayName("잘못된 입력")
  class 잘못된_입력 {

    @Test
    @DisplayName("비밀번호가 null 이면 해싱을 거부함")
    void null_은_해싱_거부() {
      assertThatThrownBy(() -> encoder.encode(null))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessageContaining("비밀번호가 비어 있음");
    }

    // 저장된 해시가 없는 계정(소셜 로그인만 쓰는 계정 등)에서 null 이 올 수 있음
    @Test
    @DisplayName("담아 둔 해시가 없으면 검증은 실패로 봄")
    void 해시가_없으면_실패() {
      assertThat(encoder.matches("Ab3!efgh", null)).isFalse();
      assertThat(encoder.matches("Ab3!efgh", "")).isFalse();
    }

    @Test
    @DisplayName("원문이 null 이면 검증은 실패로 봄")
    void 원문이_null_이면_실패() {
      assertThat(encoder.matches(null, encoder.encode("Ab3!efgh"))).isFalse();
    }
  }

  // 형식이 깨진 해시는 예외를 던지지 않고 "검증 실패" 로 다뤄야 함
  // 던지면 로그인 한 번에 500 이 나가고, 어느 계정의 해시가 깨졌는지가 응답으로 드러남
  @Nested
  @DisplayName("형식이 깨진 해시")
  class 깨진_해시 {

    @Test
    @DisplayName("조각 수가 모자라면 실패로 봄")
    void 조각_수_부족() {
      assertThat(encoder.matches("Ab3!efgh", "$nanumi$1$1000$c2FsdA")).isFalse();
    }

    @Test
    @DisplayName("접두사가 다르면 실패로 봄")
    void 접두사_불일치() {
      assertThat(encoder.matches("Ab3!efgh", "$other$1$1000$c2FsdA$aGFzaA")).isFalse();
    }

    @Test
    @DisplayName("반복 횟수가 1 보다 작으면 실패로 봄")
    void 반복_횟수가_0() {
      assertThat(encoder.matches("Ab3!efgh", "$nanumi$1$0$c2FsdA$aGFzaA")).isFalse();
    }

    @Test
    @DisplayName("salt 나 hash 가 비어 있으면 실패로 봄")
    void 빈_salt() {
      assertThat(encoder.matches("Ab3!efgh", "$nanumi$1$1000$$aGFzaA")).isFalse();
    }

    @Test
    @DisplayName("숫자가 아닌 자리가 있으면 실패로 봄")
    void 숫자가_아님() {
      assertThat(encoder.matches("Ab3!efgh", "$nanumi$x$1000$c2FsdA$aGFzaA")).isFalse();
    }

    @Test
    @DisplayName("Base64 가 깨져 있으면 실패로 봄")
    void base64_깨짐() {
      assertThat(encoder.matches("Ab3!efgh", "$nanumi$1$1000$!!!$aGFzaA")).isFalse();
    }
  }

  // 예전에 BCrypt 로 담아 둔 계정도 로그인은 되어야 하고, 그 참에 새 형식으로 갈아타야 함
  @Nested
  @DisplayName("예전 BCrypt 해시")
  class 예전_BCrypt {

    private final String bcryptHash = new BCryptPasswordEncoder().encode("Ab3!efgh");

    @Test
    @DisplayName("BCrypt 해시도 검증은 통과함")
    void 검증_통과() {
      assertThat(encoder.matches("Ab3!efgh", bcryptHash)).isTrue();
      assertThat(encoder.matches("틀린비번", bcryptHash)).isFalse();
    }

    @Test
    @DisplayName("BCrypt 해시인지 알아봄")
    void 알아봄() {
      assertThat(encoder.isLegacyHash(bcryptHash)).isTrue();
      assertThat(encoder.isLegacyHash(encoder.encode("Ab3!efgh"))).isFalse();
      assertThat(encoder.isLegacyHash(null)).isFalse();
    }

    @Test
    @DisplayName("BCrypt 해시는 무조건 새 형식으로 갈아탐")
    void 무조건_갈아탐() {
      assertThat(encoder.upgradeEncoding(bcryptHash)).isTrue();
    }
  }

  @Nested
  @DisplayName("다시 해싱해야 하는지 판단")
  class 재해싱_판단 {

    @Test
    @DisplayName("지금 파라미터로 만든 해시는 그대로 둠")
    void 그대로_둠() {
      assertThat(encoder.upgradeEncoding(encoder.encode("Ab3!efgh"))).isFalse();
    }

    // 반복 횟수를 올린 뒤 로그인하면 그 자리에서 새 파라미터로 다시 해싱되어야 함
    @Test
    @DisplayName("반복 횟수가 설정보다 낮으면 갈아탐")
    void 반복_횟수가_낮으면() {
      String oldHash = encoderWith(1000).encode("Ab3!efgh");

      assertThat(encoderWith(2000).upgradeEncoding(oldHash)).isTrue();
    }

    @Test
    @DisplayName("해시가 없거나 읽지 못하면 갈아타지 않음")
    void 읽지_못하면() {
      assertThat(encoder.upgradeEncoding(null)).isFalse();
      assertThat(encoder.upgradeEncoding("")).isFalse();
      assertThat(encoder.upgradeEncoding("$nanumi$1$1000$c2FsdA")).isFalse();
    }
  }

  @Nested
  @DisplayName("설정값 안전 장치")
  class 설정값_안전장치 {

    @Test
    @DisplayName("반복 횟수가 1 보다 작으면 해싱을 거부함")
    void 반복_횟수가_1_미만() {
      assertThatThrownBy(() -> encoderWith(0).encode("Ab3!efgh"))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("1 이상이어야 함");
    }

    // 저장 형식에 반복 횟수가 그대로 들어가서 자릿수만큼 해시가 길어짐.
    // 기본값 100000(6자리)이 정확히 83자로 칸을 꽉 채우고 있어 7자리가 되면 넘침
    @Test
    @DisplayName("해시가 accounts.password 칸보다 길어지는 설정이면 기동을 막음")
    void 칸보다_길어지면_기동_거부() {
      assertThatThrownBy(() -> encoderWith(1_000_000).capacityCheck())
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("84자 > 83자");
    }

    @Test
    @DisplayName("기본값(10만)은 칸에 정확히 들어감")
    void 기본값은_통과() {
      assertThat(encoderWith(100_000).encode("Ab3!efgh")).hasSize(83);
    }
  }

  // 버전·반복 횟수를 해시에 같이 적어 두는 이유가 이것임
  // 저장 형식을 바꿀 날이 오면, 로그인하는 사람부터 차례로 새 형식으로 옮겨야 함
  @Nested
  @DisplayName("버전이 다른 해시")
  class 버전_불일치 {

    @Test
    @DisplayName("버전이 지금과 다르면 반복 횟수와 무관하게 갈아탐")
    void 버전이_다르면_갈아탐() {
      // 반복 횟수는 설정과 같게 두어, 갈아타는 판단이 버전만으로 내려졌음을 분명히 함
      assertThat(encoder.upgradeEncoding("$nanumi$2$1000$c2FsdA$aGFzaA")).isTrue();
    }
  }

  // 아래 둘은 parse() 가 조각을 하나씩 제대로 검사하는지 보는 것임
  // 이 검사가 느슨하면 형식이 깨진 값으로 PBKDF2 를 돌리게 되고, 거기서 터지면 로그인이 500 이 됨
  @Nested
  @DisplayName("조각 모양이 어긋난 해시")
  class 조각_모양 {

    // 맨 앞은 반드시 빈 문자열이어야 함($ 로 시작하므로)
    @Test
    @DisplayName("$ 로 시작하지 않으면 실패로 봄")
    void 앞에_군더더기() {
      assertThat(encoder.matches("Ab3!efgh", "x$nanumi$1$1000$c2FsdA$aGFzaA")).isFalse();
      assertThat(encoder.upgradeEncoding("x$nanumi$1$1000$c2FsdA$aGFzaA")).isFalse();
    }

    @Test
    @DisplayName("hash 자리가 비어 있으면 실패로 봄")
    void 빈_hash() {
      assertThat(encoder.matches("Ab3!efgh", "$nanumi$1$1000$c2FsdA$")).isFalse();
    }
  }

  // PBKDF2WithHmacSHA256 은 JDK 에 항상 들어 있어서 실제로는 여기로 올 수 없음
  // 그래도 catch 가 예외를 삼키지 않고 다시 던지는지는 확인해 둬야 함.
  // 삼키면 null 해시가 그대로 DB 로 내려가고, 그 계정은 다시 로그인할 수 없게 됨
  //
  // JDK 가 알고리즘을 못 내주는 상황을 흉내 내려고 정적 메서드를 잠시 바꿔 끼움
  @Nested
  @DisplayName("JDK 가 알고리즘을 못 내줄 때")
  class 알고리즘_없음 {

    @Test
    @DisplayName("해싱이 실패하면 삼키지 않고 기동·요청을 끊음")
    void 해싱_실패는_그대로_올림() {
      try (MockedStatic<SecretKeyFactory> factory = mockStatic(SecretKeyFactory.class)) {
        factory
            .when(() -> SecretKeyFactory.getInstance(anyString()))
            .thenThrow(new NoSuchAlgorithmException("PBKDF2WithHmacSHA256 없음"));

        assertThatThrownBy(() -> encoder.encode("Ab3!efgh"))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("비밀번호 해시를 만들지 못함")
            .hasCauseInstanceOf(NoSuchAlgorithmException.class);
      }
    }
  }
}
