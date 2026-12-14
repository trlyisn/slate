import fs from 'fs';
import path from 'path';

import { EPORNER_WEBVIEW_POLICY } from '@/services/providers/eporner';
import { REDTUBE_WEBVIEW_POLICY } from '@/services/providers/redtube';
import { buildHardeningScript } from '../hardeningScript';
import { isAllowedNavigationUrl } from '../policy';

describe('isAllowedNavigationUrl', () => {
  it('allows first-party HTTPS hosts and valid subdomains', () => {
    expect(isAllowedNavigationUrl('https://www.eporner.com/embed/abc/', EPORNER_WEBVIEW_POLICY)).toBe(
      true,
    );
    expect(isAllowedNavigationUrl('https://eporner.com/', EPORNER_WEBVIEW_POLICY)).toBe(true);
    expect(
      isAllowedNavigationUrl('https://static-eu.eporner.com/player/main.js', EPORNER_WEBVIEW_POLICY),
    ).toBe(true);
  });

  it('allows about:blank and safe blob URLs', () => {
    expect(isAllowedNavigationUrl('about:blank', EPORNER_WEBVIEW_POLICY)).toBe(true);
    expect(
      isAllowedNavigationUrl('blob:https://www.eporner.com/1234-5678', EPORNER_WEBVIEW_POLICY),
    ).toBe(true);
    expect(isAllowedNavigationUrl('blob:https://evil.com/1234', EPORNER_WEBVIEW_POLICY)).toBe(false);
  });

  it('blocks suffix-spoofing, third-party ad hosts, and HTTP downgrade', () => {
    expect(isAllowedNavigationUrl('https://noteporner.com/watch', EPORNER_WEBVIEW_POLICY)).toBe(
      false,
    );
    expect(
      isAllowedNavigationUrl('https://eporner.com.evil.com/pop', EPORNER_WEBVIEW_POLICY),
    ).toBe(false);
    expect(isAllowedNavigationUrl('https://syndication.exosrv.com/ad', EPORNER_WEBVIEW_POLICY)).toBe(
      false,
    );
    expect(isAllowedNavigationUrl('http://www.eporner.com/embed/abc/', EPORNER_WEBVIEW_POLICY)).toBe(
      false,
    );
  });

  it('blocks dangerous URL schemes', () => {
    expect(isAllowedNavigationUrl('javascript:alert(1)', EPORNER_WEBVIEW_POLICY)).toBe(false);
    expect(isAllowedNavigationUrl('data:text/html,<h1>ad</h1>', EPORNER_WEBVIEW_POLICY)).toBe(
      false,
    );
    expect(isAllowedNavigationUrl('itms-apps://itunes.apple.com/app', EPORNER_WEBVIEW_POLICY)).toBe(
      false,
    );
    expect(isAllowedNavigationUrl('intent://open', EPORNER_WEBVIEW_POLICY)).toBe(false);
    expect(isAllowedNavigationUrl('mailto:test@example.com', EPORNER_WEBVIEW_POLICY)).toBe(false);
    expect(isAllowedNavigationUrl('', EPORNER_WEBVIEW_POLICY)).toBe(false);
  });

  it('allows RedTube embeds and blocks spoofed domains', () => {
    expect(
      isAllowedNavigationUrl('https://embed.redtube.com/?id=317681621', REDTUBE_WEBVIEW_POLICY),
    ).toBe(true);
    expect(
      isAllowedNavigationUrl('https://www.redtube.com/317681621', REDTUBE_WEBVIEW_POLICY),
    ).toBe(true);
    expect(
      isAllowedNavigationUrl('https://notredtube.com/?id=1', REDTUBE_WEBVIEW_POLICY),
    ).toBe(false);
    expect(
      isAllowedNavigationUrl('https://syndication.exosrv.com/ad', REDTUBE_WEBVIEW_POLICY),
    ).toBe(false);
  });
});

describe('buildHardeningScript', () => {
  it('embeds policy hosts and hardening primitives', () => {
    const script = buildHardeningScript(EPORNER_WEBVIEW_POLICY);
    expect(script).toContain('www.eporner.com');
    expect(script).toContain("Object.defineProperty(window, 'open'");
    expect(script).toContain('MutationObserver');
    expect(script).toContain('__SLATE_HARDENED__');
  });
});

describe('native/ios/slate-content-rules.json', () => {
  const rulesPath = path.resolve(__dirname, '../../../../native/ios/slate-content-rules.json');
  const raw = fs.readFileSync(rulesPath, 'utf8');
  const rules = JSON.parse(raw) as {
    trigger: {
      'url-filter': string;
      'if-domain'?: string[];
      'unless-domain'?: string[];
    };
    action: {
      type: string;
      selector?: string;
    };
  }[];

  it('contains valid non-empty Safari Content Blocker rules using ASCII-only regexes', () => {
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBeGreaterThanOrEqual(4);
    expect(raw).toContain('*redtube.com');

    for (const rule of rules) {
      const filter = rule.trigger['url-filter'];
      expect(typeof filter).toBe('string');
      expect(filter.length).toBeGreaterThan(0);

      // WebKit WKContentRuleList requires ASCII-only url-filter
      expect(/^[\x20-\x7E]+$/.test(filter)).toBe(true);
      // Disallow lookaheads and non-greedy quantifiers rejected by WebKit
      expect(filter).not.toMatch(/\(\?|\*\?|\+\?/);
      // Confirm standard JS regex compilation succeeds too
      expect(() => new RegExp(filter)).not.toThrow();

      for (const domainList of [rule.trigger['if-domain'], rule.trigger['unless-domain']]) {
        if (!domainList) continue;
        for (const domain of domainList) {
          expect(domain).toBe(domain.toLowerCase());
          expect(/^[\x20-\x7E]+$/.test(domain)).toBe(true);
        }
      }

      expect(['block', 'block-cookies', 'css-display-none', 'ignore-previous-rules']).toContain(
        rule.action.type,
      );
      if (rule.action.type === 'css-display-none') {
        expect(typeof rule.action.selector).toBe('string');
        expect(rule.action.selector!.length).toBeGreaterThan(0);
      }
    }
  });
});
