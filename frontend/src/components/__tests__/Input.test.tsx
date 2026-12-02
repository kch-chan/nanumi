import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Checkbox from '../Checkbox';
import Input from '../Input';
import PasswordInput from '../PasswordInput';

afterEach(() => {
  cleanup();
});

describe('Input', () => {
  // 라벨과 입력칸이 htmlFor/id 로 이어져야 라벨을 눌러도 커서가 들어가고,
  // 보조 기술이 "이 칸의 이름" 을 읽어 줄 수 있음
  it('라벨과 입력칸이 이어져 있다', () => {
    render(<Input label="이메일" />);

    const input = screen.getByLabelText('이메일');
    expect(input.tagName).toBe('INPUT');
  });

  it('id 를 직접 주면 그 값을 쓴다', () => {
    render(<Input label="이메일" id="my-email" />);

    expect(screen.getByLabelText('이메일').getAttribute('id')).toBe('my-email');
  });

  // 오류 문구가 칸과 이어져 있지 않으면, 화면을 못 보는 이용자는
  // 테두리가 빨갛다는 것도 왜 틀렸는지도 알 수 없음
  it('오류가 있으면 문구를 띄우고 칸과 이어 준다', () => {
    render(<Input label="이메일" error="이메일을 입력해 주세요." />);

    const input = screen.getByLabelText('이메일');
    const message = screen.getByText('이메일을 입력해 주세요.');

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe(
      message.getAttribute('id'),
    );
  });

  // false 를 넣으면 aria-invalid="false" 가 남아서 "검사했고 정상" 이라는 뜻이 되어 버림
  // 오류가 없을 때는 속성 자체를 빼는 편이 맞음
  it('오류가 없으면 aria-invalid 를 붙이지 않는다', () => {
    render(<Input label="이메일" />);

    expect(
      screen.getByLabelText('이메일').getAttribute('aria-invalid'),
    ).toBeNull();
  });

  it('도움말을 띄우고 칸과 이어 준다', () => {
    render(<Input label="닉네임" helperText="한글/영문/숫자 2~10자" />);

    const input = screen.getByLabelText('닉네임');
    const helper = screen.getByText('한글/영문/숫자 2~10자');

    expect(input.getAttribute('aria-describedby')).toBe(
      helper.getAttribute('id'),
    );
  });

  // 둘 다 주면 오류가 이김. 고쳐야 할 것을 먼저 보여 줘야 하기 때문임
  it('오류와 도움말이 같이 오면 오류만 보여 준다', () => {
    render(<Input label="닉네임" helperText="도움말" error="오류" />);

    expect(screen.getByText('오류')).toBeTruthy();
    expect(screen.queryByText('도움말')).toBeNull();
  });

  it('라벨이 없으면 라벨을 그리지 않는다', () => {
    const { container } = render(
      <Input placeholder="아파트명을 검색 또는 입력" />,
    );

    expect(container.querySelector('label')).toBeNull();
    expect(
      screen.getByPlaceholderText('아파트명을 검색 또는 입력'),
    ).toBeTruthy();
  });

  it('좌우 아이콘을 넣으면 함께 그린다', () => {
    render(
      <Input
        label="검색"
        leftIcon={<span>돋보기</span>}
        rightIcon={<span>지우기</span>}
      />,
    );

    expect(screen.getByText('돋보기')).toBeTruthy();
    expect(screen.getByText('지우기')).toBeTruthy();
  });

  it('입력하면 onChange 가 불린다', () => {
    const onChange = vi.fn();
    render(<Input label="이메일" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('이메일'), {
      target: { value: 'a@b.com' },
    });

    expect(onChange).toHaveBeenCalled();
  });
});

describe('PasswordInput', () => {
  it('처음에는 입력 내용을 가린다', () => {
    render(<PasswordInput label="비밀번호" />);

    expect(screen.getByLabelText('비밀번호').getAttribute('type')).toBe(
      'password',
    );
  });

  it('눈 버튼을 누르면 보이고, 다시 누르면 가려진다', () => {
    render(<PasswordInput label="비밀번호" />);

    const input = screen.getByLabelText('비밀번호');
    const toggle = screen.getByRole('button');

    fireEvent.click(toggle);
    expect(input.getAttribute('type')).toBe('text');

    fireEvent.click(toggle);
    expect(input.getAttribute('type')).toBe('password');
  });

  // 폼 안에 있으므로 type="button" 이어야 함. submit 이면 눈을 누를 때마다 폼이 제출됨
  it('눈 버튼은 폼을 제출하지 않는다', () => {
    render(<PasswordInput label="비밀번호" />);

    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });

  it('오류 문구를 그대로 넘긴다', () => {
    render(
      <PasswordInput label="비밀번호" error="비밀번호를 입력해 주세요." />,
    );

    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeTruthy();
    expect(screen.getByLabelText('비밀번호').getAttribute('aria-invalid')).toBe(
      'true',
    );
  });
});

describe('Checkbox', () => {
  it('라벨을 누르면 체크가 바뀐다', () => {
    const onChange = vi.fn();
    render(<Checkbox label="전체 동의" checked={false} onChange={onChange} />);

    fireEvent.click(screen.getByText('전체 동의'));

    expect(onChange).toHaveBeenCalledOnce();
  });

  it('checked 를 그대로 반영한다', () => {
    render(<Checkbox label="(필수) 서비스 이용약관 동의" checked readOnly />);

    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(
      true,
    );
  });

  it('라벨이 없어도 체크박스는 그린다', () => {
    render(<Checkbox checked={false} readOnly />);

    expect(screen.getByRole('checkbox')).toBeTruthy();
  });
});
