package com.nanumi.api.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.nanumi.api.config.JwtConfig;
import com.nanumi.api.security.JwtTokenProvider.TokenType;
import java.lang.reflect.Method;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.Base64;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

// 키 파일을 두지 않고, 테스트 안에서 만든 키를 PEM 본문으로 넘겨서 확인함
// 운영에서 비밀 저장소가 파일 대신 문자열로 키를 줄 때와 같은 경로임
@DisplayName("JWT 토큰")
class JwtTokenProviderTest {

  private static String privateKeyPem;
  private static String publicKeyPem;

  @BeforeAll
  static void generateKeys() throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
    generator.initialize(2048);
    KeyPair pair = generator.generateKeyPair();

    privateKeyPem = pem("PRIVATE KEY", pair.getPrivate().getEncoded());
    publicKeyPem = pem("PUBLIC KEY", pair.getPublic().getEncoded());
  }

  private static String pem(String type, byte[] der) {
    return "-----BEGIN "
        + type
        + "-----\n"
        + Base64.getMimeEncoder(64, new byte[] {'\n'}).encodeToString(der)
        + "\n-----END "
        + type
        + "-----\n";
  }

  private JwtTokenProvider providerWith(long accessExpiration) throws Exception {
    JwtConfig config = new JwtConfig();
    config.setPrivateKey(privateKeyPem);
    config.setPublicKey(publicKeyPem);
    config.setAccessTokenExpiration(accessExpiration);
    config.setRefreshTokenExpiration(1_209_600_000L);

    JwtTokenProvider provider = new JwtTokenProvider(config);
    // 스프링이 불러 주는 초기화 메서드를 직접 부름
    Method init = JwtTokenProvider.class.getDeclaredMethod("init");
    init.setAccessible(true);
    init.invoke(provider);
    return provider;
  }

  @Test
  @DisplayName("액세스 토큰을 만들고 다시 읽으면 회원 번호가 나옴")
  void 액세스_토큰_왕복() throws Exception {
    JwtTokenProvider provider = providerWith(900_000L);

    String token = provider.createAccessToken(42);

    assertThat(provider.resolveUserId(token, TokenType.ACCESS)).contains(42);
  }

  // 종류를 구분하지 않으면 14일짜리 리프레시 토큰을 액세스 토큰처럼 쓸 수 있게 됨
  @Test
  @DisplayName("리프레시 토큰은 액세스 토큰 자리에서 거부됨")
  void 리프레시_토큰은_액세스로_못_씀() throws Exception {
    JwtTokenProvider provider = providerWith(900_000L);

    String refresh = provider.createRefreshToken(42);

    assertThat(provider.resolveUserId(refresh, TokenType.REFRESH)).contains(42);
    assertThat(provider.resolveUserId(refresh, TokenType.ACCESS)).isEmpty();
  }

  @Test
  @DisplayName("만료된 토큰은 거부됨")
  void 만료된_토큰은_거부됨() throws Exception {
    // 유효 기간을 음수로 줘서 이미 만료된 토큰을 만듦
    JwtTokenProvider provider = providerWith(-1_000L);

    String token = provider.createAccessToken(42);

    assertThat(provider.resolveUserId(token, TokenType.ACCESS)).isEmpty();
  }

  @Test
  @DisplayName("서명이 망가진 토큰은 거부됨")
  void 망가진_토큰은_거부됨() throws Exception {
    JwtTokenProvider provider = providerWith(900_000L);

    String token = provider.createAccessToken(42);

    assertThat(provider.resolveUserId(token + "x", TokenType.ACCESS)).isEmpty();
    assertThat(provider.resolveUserId("전혀 토큰이 아님", TokenType.ACCESS)).isEmpty();
    assertThat(provider.resolveUserId(null, TokenType.ACCESS)).isEmpty();
    assertThat(provider.resolveUserId("   ", TokenType.ACCESS)).isEmpty();
  }

  @Test
  @DisplayName("리프레시 토큰 수명을 알려 줌")
  void 리프레시_수명() throws Exception {
    assertThat(providerWith(900_000L).getRefreshTokenExpiration()).isEqualTo(1_209_600_000L);
  }

  private JwtTokenProvider initialized(JwtConfig config) throws Exception {
    JwtTokenProvider provider = new JwtTokenProvider(config);
    Method init = JwtTokenProvider.class.getDeclaredMethod("init");
    init.setAccessible(true);
    init.invoke(provider);
    return provider;
  }

  // 운영은 Render Secret Files 가 /etc/secrets/*.pem 에 파일로 놓아 주므로 이 경로로 읽는다
  @Nested
  @DisplayName("키를 파일에서 읽기")
  class 파일에서_읽기 {

    @Test
    @DisplayName("경로로 넣은 키로도 토큰을 만들고 읽음")
    void 경로로_넣은_키(@TempDir Path dir) throws Exception {
      Path priv = dir.resolve("private_key.pem");
      Path pub = dir.resolve("public_key.pem");
      Files.writeString(priv, privateKeyPem);
      Files.writeString(pub, publicKeyPem);

      JwtConfig config = new JwtConfig();
      // 본문은 비워 두고 경로만 줌 -> pemOf 가 파일을 읽는 쪽으로 감
      config.setPrivateKeyPath("file:" + priv.toAbsolutePath());
      config.setPublicKeyPath("file:" + pub.toAbsolutePath());
      config.setAccessTokenExpiration(900_000L);
      config.setRefreshTokenExpiration(1_209_600_000L);

      JwtTokenProvider provider = initialized(config);
      String token = provider.createAccessToken(7);

      assertThat(provider.resolveUserId(token, TokenType.ACCESS)).contains(7);
    }
  }

  // 저장소를 새로 받으면 keys/*.pem 이 없다(.gitignore 대상). 개발·테스트 프로필은
  // 그때 기동이 실패하지 않도록 한 쌍 만들어 쓴다. 운영은 이 설정이 false 라 여기로 오지 않음
  @Nested
  @DisplayName("키가 없을 때 임시 생성")
  class 임시_생성 {

    @Test
    @DisplayName("키가 하나도 없으면 만들어서 씀")
    void 없으면_만듦() throws Exception {
      JwtConfig config = new JwtConfig();
      config.setGenerateKeyIfMissing(true);
      config.setAccessTokenExpiration(900_000L);
      config.setRefreshTokenExpiration(1_209_600_000L);

      JwtTokenProvider provider = initialized(config);
      String token = provider.createAccessToken(11);

      assertThat(provider.resolveUserId(token, TokenType.ACCESS)).contains(11);
    }

    // 설정에 키가 들어 있으면 임시 생성으로 가지 않고 그 키를 써야 함
    // 안 그러면 재시작마다 키가 바뀌어 발급된 토큰이 전부 무효가 됨
    @Test
    @DisplayName("설정에 키가 있으면 임시 생성하지 않고 그 키를 씀")
    void 있으면_그_키를_씀() throws Exception {
      JwtConfig withKey = new JwtConfig();
      withKey.setGenerateKeyIfMissing(true);
      withKey.setPrivateKey(privateKeyPem);
      withKey.setPublicKey(publicKeyPem);
      withKey.setAccessTokenExpiration(900_000L);
      withKey.setRefreshTokenExpiration(1_209_600_000L);

      String token = initialized(withKey).createAccessToken(5);

      // 같은 키를 쓴 다른 인스턴스가 읽어낼 수 있으면 임시 키가 아니라는 뜻임
      assertThat(providerWith(900_000L).resolveUserId(token, TokenType.ACCESS)).contains(5);
    }

    // 경로를 적어 뒀는데 파일이 없는 상태임. 저장소를 새로 받으면 이게 기본값이다
    @Test
    @DisplayName("경로만 적어 두고 파일이 없으면 만들어서 씀")
    void 경로가_가리키는_파일이_없으면_만듦() throws Exception {
      JwtConfig config = new JwtConfig();
      config.setGenerateKeyIfMissing(true);
      config.setPrivateKeyPath("file:없는-폴더/private_key.pem");
      config.setPublicKeyPath("file:없는-폴더/public_key.pem");
      config.setAccessTokenExpiration(900_000L);
      config.setRefreshTokenExpiration(1_209_600_000L);

      JwtTokenProvider provider = initialized(config);

      assertThat(provider.resolveUserId(provider.createAccessToken(13), TokenType.ACCESS))
          .contains(13);
    }

    // "jwt.private-key-path:" 처럼 값 없이 적으면 빈 문자열이 들어옴
    @Test
    @DisplayName("경로가 빈칸이면 만들어서 씀")
    void 경로가_빈칸이면_만듦() throws Exception {
      JwtConfig config = new JwtConfig();
      config.setGenerateKeyIfMissing(true);
      config.setPrivateKeyPath("   ");
      config.setPublicKeyPath("   ");
      config.setAccessTokenExpiration(900_000L);
      config.setRefreshTokenExpiration(1_209_600_000L);

      JwtTokenProvider provider = initialized(config);

      assertThat(provider.resolveUserId(provider.createAccessToken(14), TokenType.ACCESS))
          .contains(14);
    }

    // 키 파일이 있으면 임시 생성으로 가지 않고 그 파일을 읽어야 함
    // 안 그러면 재시작마다 키가 바뀌어 발급된 토큰이 전부 무효가 됨
    @Test
    @DisplayName("경로에 파일이 있으면 임시 생성하지 않고 그 파일을 읽음")
    void 파일이_있으면_그_파일을_씀(@TempDir Path dir) throws Exception {
      Path priv = dir.resolve("private_key.pem");
      Path pub = dir.resolve("public_key.pem");
      Files.writeString(priv, privateKeyPem);
      Files.writeString(pub, publicKeyPem);

      JwtConfig config = new JwtConfig();
      config.setGenerateKeyIfMissing(true);
      config.setPrivateKeyPath("file:" + priv.toAbsolutePath());
      config.setPublicKeyPath("file:" + pub.toAbsolutePath());
      config.setAccessTokenExpiration(900_000L);
      config.setRefreshTokenExpiration(1_209_600_000L);

      String token = initialized(config).createAccessToken(15);

      // 같은 키를 쓴 다른 인스턴스가 읽어내면 임시 키가 아니라는 뜻임
      assertThat(providerWith(900_000L).resolveUserId(token, TokenType.ACCESS)).contains(15);
    }

    // PEM 본문 자리를 값 없이 적으면 빈 문자열이 들어옴. 그때는 경로를 봐야 함
    @Test
    @DisplayName("PEM 본문이 빈칸이면 경로에서 읽음")
    void 본문이_빈칸이면_경로를_봄(@TempDir Path dir) throws Exception {
      Path priv = dir.resolve("private_key.pem");
      Path pub = dir.resolve("public_key.pem");
      Files.writeString(priv, privateKeyPem);
      Files.writeString(pub, publicKeyPem);

      JwtConfig config = new JwtConfig();
      config.setPrivateKey("   ");
      config.setPublicKey("   ");
      config.setPrivateKeyPath("file:" + priv.toAbsolutePath());
      config.setPublicKeyPath("file:" + pub.toAbsolutePath());
      config.setAccessTokenExpiration(900_000L);
      config.setRefreshTokenExpiration(1_209_600_000L);

      JwtTokenProvider provider = initialized(config);

      assertThat(provider.resolveUserId(provider.createAccessToken(16), TokenType.ACCESS))
          .contains(16);
    }
  }
}
