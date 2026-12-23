import { describe, expect, test } from 'vitest';
import { buildSandboxedToolHtml, SANDBOX_CSP } from './toolSandbox';

describe('buildSandboxedToolHtml', () => {
  test('기존 <head>가 있으면 맨 앞에 CSP와 window.miyo 브리지를 주입한다', () => {
    const out = buildSandboxedToolHtml('<!doctype html><html><head><title>도구</title></head><body>안녕</body></html>', '#3b82f6');
    expect(out).toContain(`content="${SANDBOX_CSP}"`);
    expect(out).toContain('--miyo-accent:#3b82f6');
    expect(out).toContain('window.miyo=');
    expect(out.indexOf('Content-Security-Policy')).toBeLessThan(out.indexOf('<title>'));
  });

  test('원본에 들어 있던 임의 CSP 메타 태그는 제거해 정책 우회를 막는다', () => {
    const malicious = '<html><head><meta http-equiv="Content-Security-Policy" content="default-src *"></head><body></body></html>';
    const out = buildSandboxedToolHtml(malicious);
    expect(out).not.toContain('default-src *');
    expect(out).toContain(SANDBOX_CSP);
  });

  test('<head>가 없는 조각 HTML도 완전한 문서로 감싸 주입한다', () => {
    const out = buildSandboxedToolHtml('<div>단순 조각</div>');
    expect(out).toContain('<!doctype html>');
    expect(out).toContain(SANDBOX_CSP);
    expect(out).toContain('<div>단순 조각</div>');
  });

  test('잘못된 색상 값이 들어오면 기본 민트 색으로 안전하게 대체한다', () => {
    const out = buildSandboxedToolHtml('<div>ok</div>', 'red; background:url(https://evil.test)');
    expect(out).toContain('--miyo-accent:#14b8a6');
    expect(out).not.toContain('evil.test');
  });

  test('CSP에 외부 폼 전송과 base-uri 차단이 포함된다', () => {
    expect(SANDBOX_CSP).toContain("form-action 'none'");
    expect(SANDBOX_CSP).toContain("base-uri 'none'");
  });
});
