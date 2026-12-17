import { Capacitor } from '@capacitor/core';

const LOCAL_API_BASE_URL = 'http://localhost:8787/api';
const PRODUCTION_API_BASE_URL = 'https://api.bumpalert.thepixelwriter.com/api';

export function resolveApiBaseUrl(isNativePlatform: boolean, hostname: string): string {
  const isLocalWebHost = hostname === 'localhost' || hostname === '127.0.0.1';
  return !isNativePlatform && isLocalWebHost ? LOCAL_API_BASE_URL : PRODUCTION_API_BASE_URL;
}

export const API_BASE_URL = resolveApiBaseUrl(Capacitor.isNativePlatform(), window.location.hostname);
