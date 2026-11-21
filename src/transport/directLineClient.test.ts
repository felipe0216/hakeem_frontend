import { describe, expect, it } from 'vitest';
import { trustedDirectLineDomain } from './directLineClient';

describe('trustedDirectLineDomain', () => {
  it('accepts Microsoft Direct Line hosts over https', () => {
    expect(trustedDirectLineDomain('https://directline.botframework.com/v3/directline')).toBe(
      'https://directline.botframework.com/v3/directline',
    );
    expect(
      trustedDirectLineDomain('https://europe.directline.botframework.com/v3/directline/'),
    ).toBe('https://europe.directline.botframework.com/v3/directline');
  });

  it('rejects other hosts, look-alikes, http and junk', () => {
    expect(trustedDirectLineDomain('https://evil.example/v3/directline')).toBeUndefined();
    expect(trustedDirectLineDomain('https://botframework.com.evil.example/x')).toBeUndefined();
    expect(trustedDirectLineDomain('https://notbotframework.com/x')).toBeUndefined();
    expect(
      trustedDirectLineDomain('http://directline.botframework.com/v3/directline'),
    ).toBeUndefined();
    expect(trustedDirectLineDomain('not a url')).toBeUndefined();
    expect(trustedDirectLineDomain(undefined)).toBeUndefined();
  });
});
