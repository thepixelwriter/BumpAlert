import { resolveApiBaseUrl } from './api-endpoint';

describe('API endpoint selection', () => {
  it('uses the public HTTPS API for native app builds', () => {
    expect(resolveApiBaseUrl(true, 'localhost')).toBe('https://api.bumpalert.thepixelwriter.com/api');
  });

  it('uses the local API only for local web development', () => {
    expect(resolveApiBaseUrl(false, 'localhost')).toBe('http://localhost:8787/api');
    expect(resolveApiBaseUrl(false, 'bumpalert.thepixelwriter.com')).toBe('https://api.bumpalert.thepixelwriter.com/api');
  });
});
