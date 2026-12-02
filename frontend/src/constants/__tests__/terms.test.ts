import { describe, expect, it } from 'vitest';
import {
  REQUIRED_TERMS_KEYS,
  TERMS_DOCUMENTS,
  findTermsDocument,
  toAgreementPayload,
} from '../terms';

// 이 파일은 화면 문구이면서 동시에 "동의 기록" 의 근거임
// 서버(TermsAgreement.Type)와 같은 목록·같은 판을 들고 있어야 하므로 모양을 고정해 둠
describe('약관 상수', () => {
  it('가입 화면에 보이는 순서대로 담겨 있다', () => {
    expect(TERMS_DOCUMENTS.map((d) => d.key)).toEqual([
      'service',
      'privacy',
      'marketing',
    ]);
  });

  // 필수 목록이 바뀌면 서버의 필수 약관 검사와 어긋나 가입이 400 으로 막힘
  it('필수 약관은 서비스 이용약관과 개인정보 수집·이용 둘뿐이다', () => {
    expect(REQUIRED_TERMS_KEYS).toEqual(['service', 'privacy']);
    expect(TERMS_DOCUMENTS.find((d) => d.key === 'marketing')?.required).toBe(
      false,
    );
  });

  it('모든 약관에 라벨·제목·시행일자·본문이 있다', () => {
    for (const document of TERMS_DOCUMENTS) {
      expect(document.label.length).toBeGreaterThan(0);
      expect(document.title.length).toBeGreaterThan(0);
      expect(document.effectiveDate.length).toBeGreaterThan(0);
      expect(document.sections.length).toBeGreaterThan(0);
    }
  });

  it('라벨에 필수·선택이 드러난다', () => {
    for (const document of TERMS_DOCUMENTS) {
      expect(
        document.label.startsWith(document.required ? '(필수)' : '(선택)'),
      ).toBe(true);
    }
  });

  describe('findTermsDocument', () => {
    it('key 로 전문을 찾는다', () => {
      expect(findTermsDocument('service')?.title).toBe('서비스 이용약관');
      expect(findTermsDocument('privacy')?.title).toBe(
        '개인정보 수집·이용 동의',
      );
      expect(findTermsDocument('marketing')?.title).toBe(
        '마케팅 정보 수신 동의',
      );
    });

    // 모달이 닫혀 있을 때 null 이 들어옴
    it('null 이면 null 을 준다', () => {
      expect(findTermsDocument(null)).toBeNull();
    });
  });

  describe('toAgreementPayload', () => {
    it('체크한 것과 안 한 것을 모두 담는다', () => {
      expect(toAgreementPayload({ service: true, privacy: true })).toEqual([
        { key: 'service', version: expect.any(String), agreed: true },
        { key: 'privacy', version: expect.any(String), agreed: true },
        // 선택 약관을 거부한 사실도 기록 대상이라 빠뜨리지 않음
        { key: 'marketing', version: expect.any(String), agreed: false },
      ]);
    });

    it('아무것도 체크하지 않아도 세 건을 모두 보낸다', () => {
      const payload = toAgreementPayload({});

      expect(payload).toHaveLength(3);
      expect(payload.every((item) => item.agreed === false)).toBe(true);
    });

    it('version 에는 그 약관의 시행일자가 들어간다', () => {
      for (const item of toAgreementPayload({})) {
        expect(item.version).toBe(findTermsDocument(item.key)?.effectiveDate);
      }
    });
  });
});
