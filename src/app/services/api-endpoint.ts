import { Capacitor } from '@capacitor/core';

const isLocalWebDevelopment =
  !Capacitor.isNativePlatform() &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const API_BASE_URL = isLocalWebDevelopment
  ? 'http://localhost:8787/api'
  : 'https://api.bumpalert.thepixelwriter.com/api';
