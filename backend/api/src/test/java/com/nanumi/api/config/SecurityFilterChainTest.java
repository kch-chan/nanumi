package com.nanumi.api.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.access.ExceptionTranslationFilter;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

// 필터 체인을 실제로 태워 보는 테스트임
//
// 왜 필요한가: AuthControllerTest 는 standaloneSetup 이라 시큐리티가 아예 뜨지 않는다.
// 그래서 "인증이 필요한 경로를 토큰 없이 부르면 어떤 응답이 나가는지" 를 아무도 보지 않았다.
// 그 응답은 컨트롤러가 아니라 SecurityConfig 의 authenticationEntryPoint 가 만들고,
// 본문도 ErrorResponse 가 아니라 거기서 손으로 쓴 JSON 이라(SecurityConfig.writeError)
// DTO 를 고쳐도 이쪽은 따라오지 않는다. 모양이 갈리는 것을 여기서 잡음
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@DisplayName("시큐리티 필터 체인")
class SecurityFilterChainTest {

  @Autowired private MockMvc mockMvc;
  @Autowired private FilterChainProxy filterChainProxy;

  // 공통 오류 모양은 { status, message } 두 칸임 (docs/api-spec.md 의 "오류 응답")
  @Test
  @DisplayName("인증이 필요한 경로를 토큰 없이 부르면 401 과 공통 오류 모양으로 나감")
  void 토큰_없음() throws Exception {
    mockMvc
        .perform(post("/api/auth/logout").contentType(MediaType.APPLICATION_JSON))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.status").value(401))
        .andExpect(jsonPath("$.message").value("유효하지 않은 토큰입니다."));
  }

  @Test
  @DisplayName("망가진 토큰을 보내도 같은 401 로 나감")
  void 망가진_토큰() throws Exception {
    mockMvc
        .perform(
            post("/api/auth/withdrawal")
                .header("Authorization", "Bearer 전혀-토큰이-아님")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"Ab3!efgh\"}"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.message").value("유효하지 않은 토큰입니다."));
  }

  // 가입·로그인·재발급은 인증 없이 열려 있어야 함. 막혀 있으면 아무도 가입할 수 없다
  @Test
  @DisplayName("가입·로그인·재발급은 토큰 없이도 필터를 통과함")
  void 열린_경로() throws Exception {
    // 본문이 비어 있으므로 400 이 정상임. 401 이 나오면 경로가 막힌 것임
    mockMvc
        .perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isBadRequest());

    mockMvc
        .perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(status().isBadRequest());
  }

  // Render 가 기동 판정에 쓰는 경로임. 막히면 배포가 실패로 판정됨
  @Test
  @DisplayName("헬스 체크는 인증 없이 열려 있음")
  void 헬스_체크() throws Exception {
    mockMvc.perform(get("/actuator/health/liveness")).andExpect(status().isOk());
    mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
  }

  // health 만 열어 두었음. env·beans 는 설정값과 구조를 드러내므로 닫혀 있어야 함
  @Test
  @DisplayName("actuator 의 다른 경로는 열려 있지 않음")
  void 다른_actuator는_닫힘() throws Exception {
    mockMvc.perform(get("/actuator/env")).andExpect(status().is4xxClientError());
  }

  // 보안 헤더가 빠지면 클릭재킹·MIME 스니핑 방어가 사라짐
  @Test
  @DisplayName("보안 헤더가 응답에 실려 나감")
  void 보안_헤더() throws Exception {
    mockMvc
        .perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
        .andExpect(
            org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                .string("X-Frame-Options", "DENY"))
        .andExpect(
            org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                .string("Referrer-Policy", "no-referrer"));
  }

  // 권한 부족(403) 응답도 SecurityConfig 가 손으로 쓴 JSON 이라 DTO 를 고쳐도 따라오지 않음
  //
  // 다만 지금 규칙은 permitAll 과 authenticated 뿐이어서, 인증을 통과한 요청이
  // 권한 때문에 막히는 경로가 아직 없음. 즉 어떤 요청을 보내도 이 처리기는 발화하지 않음.
  // 그래서 체인에 꽂혀 있는 처리기를 직접 꺼내서 불러 봄.
  // 역할 기반 규칙(예: 관리자 전용 경로)이 생기는 날, 응답 모양이 이미 맞아 있어야 함
  @Test
  @DisplayName("권한 부족 처리기도 같은 공통 오류 모양으로 씀")
  void 권한_부족_처리기() throws Exception {
    AccessDeniedHandler handler = accessDeniedHandlerOf(filterChainProxy);
    MockHttpServletResponse response = new MockHttpServletResponse();

    handler.handle(new MockHttpServletRequest(), response, new AccessDeniedException("권한 없음"));

    assertThat(response.getStatus()).isEqualTo(403);
    assertThat(response.getContentType()).startsWith("application/json");
    assertThat(response.getContentAsString())
        .isEqualTo("{\"status\":403,\"code\":\"NME1007\",\"message\":\"접근 권한이 없습니다.\"}");
  }

  // 체인 안에서 403 을 담당하는 필터를 찾아 그 처리기를 꺼냄
  private AccessDeniedHandler accessDeniedHandlerOf(FilterChainProxy proxy) {
    return proxy.getFilterChains().stream()
        .flatMap(chain -> chain.getFilters().stream())
        .filter(ExceptionTranslationFilter.class::isInstance)
        .map(
            filter ->
                (AccessDeniedHandler) ReflectionTestUtils.getField(filter, "accessDeniedHandler"))
        .findFirst()
        .orElseThrow(() -> new AssertionError("체인에 ExceptionTranslationFilter 가 없음"));
  }
}
