import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../../../../api/auth';
import { TERMS_DOCUMENTS } from '../../../../constants/terms';
import { resetScrollLock } from '../../../../utils/scrollLock';
import SignupFunnel from '../SignupFunnel';
import StepComplete from '../StepComplete';
import TermsDocumentView from '../TermsDocumentView';

const user = {
  id: 1,
  nickname: '나눔이',
  aptName: '행복아파트',
  dong: '101',
  ho: '1203',
  role: 'USER',
};

function renderFunnel() {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SignupFunnel />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const 버튼 = (이름: string) => screen.getByRole('button', { name: 이름 });
const 입력 = (라벨: string, 값: string) =>
  fireEvent.change(screen.getByLabelText(라벨), { target: { value: 값 } });

function 정보입력() {
  입력('이메일', 'test@apt.com');
  입력('비밀번호', 'Apt!2345');
  입력('비밀번호 확인', 'Apt!2345');
  입력('닉네임', '나눔이');
  fireEvent.change(screen.getByPlaceholderText('아파트명을 검색 또는 입력'), {
    target: { value: '행복아파트' },
  });
  입력('동', '101');
  입력('호', '1203');
}

describe('SignupFunnel', () => {
  beforeEach(() => {
    resetScrollLock();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    resetScrollLock();
  });

  it('약관 동의 단계부터 시작한다', () => {
    renderFunnel();

    expect(screen.getByRole('heading', { name: '약관 동의' })).toBeTruthy();
    for (const document of TERMS_DOCUMENTS) {
      expect(screen.getByText(document.label)).toBeTruthy();
    }
  });

  // 이 비활성은 막는 장치가 아니라 편의임. 서버가 같은 것을 다시 검사함
  it('필수 약관을 체크하기 전에는 다음으로 갈 수 없다', () => {
    renderFunnel();

    expect((버튼('다음') as HTMLButtonElement).disabled).toBe(true);
  });

  it('전체 동의를 누르면 약관이 모두 체크되고 다음이 열린다', () => {
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes.every((box) => box.checked)).toBe(true);
    expect((버튼('다음') as HTMLButtonElement).disabled).toBe(false);
  });

  it('선택 약관만 빼도 다음으로 갈 수 있다', () => {
    renderFunnel();

    for (const document of TERMS_DOCUMENTS.filter((d) => d.required)) {
      fireEvent.click(screen.getByText(document.label));
    }

    expect((버튼('다음') as HTMLButtonElement).disabled).toBe(false);
  });

  it('"보기" 를 누르면 약관 전문이 열리고 닫아도 체크가 유지된다', () => {
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(screen.getAllByRole('button', { name: '보기' })[0]);

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getAllByText('서비스 이용약관').length).toBeGreaterThan(0);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).toBeNull();
    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes.every((box) => box.checked)).toBe(true);
  });

  // 전에는 체크 상태가 StepTerms 안에 있어서, 단계를 옮기면 언마운트되며 전부 풀렸음
  it('다음으로 갔다가 이전으로 돌아와도 체크가 풀리지 않는다', () => {
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(버튼('다음'));
    expect(screen.getByRole('heading', { name: '정보 입력' })).toBeTruthy();

    fireEvent.click(버튼('이전'));

    expect(screen.getByRole('heading', { name: '약관 동의' })).toBeTruthy();
    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(checkboxes.every((box) => box.checked)).toBe(true);
  });

  it('주소 검색을 누르면 안내 모달이 열린다', () => {
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(버튼('다음'));
    fireEvent.click(버튼('주소 검색'));

    expect(
      screen.getByText(/주소 검색 API는 추후 연동 예정입니다/),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // 모달을 닫아도 입력 단계에 그대로 머무른다
    expect(screen.getByRole('heading', { name: '정보 입력' })).toBeTruthy();
  });

  it('가입에 성공하면 완료 단계로 넘어가고 동의 기록을 함께 보낸다', async () => {
    const signup = vi
      .spyOn(authApi, 'signup')
      .mockResolvedValue({
        code: 'NMS2001',
        message: '가입이 완료되었습니다.',
        user,
      });
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(버튼('다음'));
    정보입력();
    fireEvent.click(버튼('가입하기'));

    expect(
      await screen.findByRole('heading', { name: '회원가입 완료' }),
    ).toBeTruthy();
    expect(screen.getByText(/나눔이/)).toBeTruthy();

    const payload = signup.mock.calls[0][0];
    expect(payload.email).toBe('test@apt.com');
    expect(payload.agreements).toHaveLength(TERMS_DOCUMENTS.length);
    expect(payload.agreements.every((item) => item.agreed)).toBe(true);
  });

  // 비워 두면 빈 문자열이 가는데, 그대로 담기면 "값이 있는데 빈 값" 이 됨
  it('동·호를 비우면 아예 보내지 않는다', async () => {
    const signup = vi
      .spyOn(authApi, 'signup')
      .mockResolvedValue({
        code: 'NMS2001',
        message: '가입이 완료되었습니다.',
        user,
      });
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(버튼('다음'));
    입력('이메일', 'test@apt.com');
    입력('비밀번호', 'Apt!2345');
    입력('비밀번호 확인', 'Apt!2345');
    입력('닉네임', '나눔이');
    fireEvent.change(screen.getByPlaceholderText('아파트명을 검색 또는 입력'), {
      target: { value: '행복아파트' },
    });
    fireEvent.click(버튼('가입하기'));

    await screen.findByRole('heading', { name: '회원가입 완료' });

    const payload = signup.mock.calls[0][0];
    expect(payload.dong).toBeUndefined();
    expect(payload.ho).toBeUndefined();
  });

  it('입력이 틀리면 칸마다 알려 주고 서버로 보내지 않는다', async () => {
    const signup = vi.spyOn(authApi, 'signup');
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(버튼('다음'));
    fireEvent.click(버튼('가입하기'));

    expect(await screen.findByText('이메일을 입력해 주세요.')).toBeTruthy();
    expect(screen.getByText('아파트명을 입력해 주세요.')).toBeTruthy();
    expect(signup).not.toHaveBeenCalled();
  });

  it('서버가 거부하면 폼 하단에 문구를 띄우고 머무른다', async () => {
    vi.spyOn(authApi, 'signup').mockRejectedValue(
      Object.assign(new Error('409'), {
        isAxiosError: true,
        response: {
          data: { status: 409, message: '이미 사용 중인 이메일입니다.' },
        },
      }),
    );
    renderFunnel();

    fireEvent.click(screen.getByText('전체 동의'));
    fireEvent.click(버튼('다음'));
    정보입력();
    fireEvent.click(버튼('가입하기'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('이미 사용 중인 이메일입니다.');
    expect(screen.getByRole('heading', { name: '정보 입력' })).toBeTruthy();
  });
});

describe('StepComplete', () => {
  afterEach(() => {
    cleanup();
  });

  it('닉네임으로 맞이하고 로그인으로 보낸다', () => {
    render(
      <MemoryRouter>
        <StepComplete nickname="나눔이" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: '회원가입 완료' })).toBeTruthy();
    expect(screen.getByText('나눔이')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: '로그인하러 가기' })
        .getAttribute('href'),
    ).toBe('/login');
  });
});

describe('TermsDocumentView', () => {
  afterEach(() => {
    cleanup();
  });

  it('제목과 시행일자를 보여 준다', () => {
    const terms = TERMS_DOCUMENTS[0];
    render(<TermsDocumentView terms={terms} />);

    expect(screen.getByRole('heading', { name: terms.title })).toBeTruthy();
    expect(screen.getByText(terms.effectiveDate)).toBeTruthy();
  });

  it('문단·목록·표를 각각 그린다', () => {
    const terms = {
      key: 'privacy' as const,
      label: '(필수) 확인용',
      required: true,
      title: '확인용 약관',
      effectiveDate: '시행일자 2026년 8월',
      sections: [
        {
          heading: '제1조',
          blocks: [
            { type: 'paragraph' as const, text: '문단입니다.' },
            { type: 'list' as const, items: ['첫째', '둘째'] },
            {
              type: 'table' as const,
              headers: ['항목', '보유 기한'],
              rows: [['이메일', '탈퇴 후 30일']],
            },
          ],
        },
      ],
    };

    render(<TermsDocumentView terms={terms} />);

    expect(screen.getByText('제1조')).toBeTruthy();
    expect(screen.getByText('문단입니다.')).toBeTruthy();
    expect(screen.getByText('첫째')).toBeTruthy();
    expect(
      screen.getByRole('columnheader', { name: '보유 기한' }),
    ).toBeTruthy();
    expect(screen.getByRole('cell', { name: '탈퇴 후 30일' })).toBeTruthy();
  });

  it('제목 없는 구역도 그린다', () => {
    render(
      <TermsDocumentView
        terms={{
          key: 'marketing',
          label: '(선택) 확인용',
          required: false,
          title: '확인용',
          effectiveDate: '시행일자 2026년 8월',
          sections: [
            { blocks: [{ type: 'paragraph', text: '제목 없는 문단' }] },
          ],
        }}
      />,
    );

    expect(screen.getByText('제목 없는 문단')).toBeTruthy();
  });
});
