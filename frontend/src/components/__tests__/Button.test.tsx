import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Button from '../Button';
import { SIZE_STYLES, VARIANT_STYLES, buttonClassName } from '../buttonStyles';

// 색이나 둥근 정도는 눈으로 보면 아는 부분이라 확인하지 않음
// 여기서는 눈으로는 모르는 부분만 봄: 기본 type, 로딩 중 잠금, 클래스 조합
afterEach(() => {
  cleanup();
});

describe('Button', () => {
  // <button> 의 기본 type 은 submit 이라, 폼 안의 "취소" 가 누르는 순간 제출해 버림
  // 그래서 기본값을 button 으로 뒤집어 두었고, 되돌아가면 폼이 조용히 깨짐
  it('type 을 적지 않으면 submit 이 아니라 button 이다', () => {
    render(<Button>취소</Button>);

    expect(screen.getByRole('button').getAttribute('type')).toBe('button');
  });

  it('type="submit" 을 주면 그대로 제출 버튼이 된다', () => {
    render(<Button type="submit">로그인</Button>);

    expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('누르면 onClick 이 불린다', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>보내기</Button>);

    fireEvent.click(screen.getByRole('button'));

    expect(onClick).toHaveBeenCalledOnce();
  });

  // 로딩 중에 또 누르면 같은 요청이 두 번 나감
  it('isLoading 이면 잠기고 "처리 중..." 을 보여 준다', () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        로그인
      </Button>,
    );

    const button = screen.getByRole('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText('처리 중...')).toBeTruthy();
    // 로딩 중에는 원래 글자를 감춤
    expect(screen.queryByText('로그인')).toBeNull();

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('disabled 를 주면 잠긴다', () => {
    render(<Button disabled>가입하기</Button>);

    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('로딩이 아니면 좌우 아이콘과 글자를 함께 그린다', () => {
    render(
      <Button leftIcon={<span>왼쪽</span>} rightIcon={<span>오른쪽</span>}>
        본문
      </Button>,
    );

    expect(screen.getByText('왼쪽')).toBeTruthy();
    expect(screen.getByText('본문')).toBeTruthy();
    expect(screen.getByText('오른쪽')).toBeTruthy();
  });
});

describe('buttonClassName', () => {
  it('아무것도 주지 않으면 primary / md 로 만든다', () => {
    const className = buttonClassName();

    expect(className).toContain(VARIANT_STYLES.primary);
    expect(className).toContain(SIZE_STYLES.md);
    expect(className).not.toContain('w-full');
  });

  it('variant 와 size 를 골라 넣는다', () => {
    const className = buttonClassName({ variant: 'danger', size: 'sm' });

    expect(className).toContain(VARIANT_STYLES.danger);
    expect(className).toContain(SIZE_STYLES.sm);
    expect(className).not.toContain(VARIANT_STYLES.primary);
  });

  it('fullWidth 와 추가 className 을 붙인다', () => {
    const className = buttonClassName({
      fullWidth: true,
      className: '내-클래스',
    });

    expect(className).toContain('w-full');
    expect(className).toContain('내-클래스');
  });

  // 링크를 버튼처럼 보이게 할 때 이 함수를 그대로 씀(a 안에 button 을 넣지 않으려고)
  it('Button 이 쓰는 클래스와 같은 결과를 준다', () => {
    render(
      <Button variant="outline" size="lg" fullWidth>
        로그인하러 가기
      </Button>,
    );

    expect(screen.getByRole('button').className).toBe(
      buttonClassName({
        variant: 'outline',
        size: 'lg',
        fullWidth: true,
        className: '',
      }),
    );
  });
});
