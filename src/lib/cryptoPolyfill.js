import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { sha256Bytes } from './sha256';

/**
 * Minimal Web Crypto support for PKCE on React Native.
 * Web already has crypto.subtle, getRandomValues and TextEncoder, so this
 * only fills in what Hermes is missing.
 */
class SimpleTextEncoder {
  encode(input = '') {
    const text = String(input);
    const bytes = [];

    for (let index = 0; index < text.length; index += 1) {
      let codePoint = text.charCodeAt(index);

      if (
        codePoint >= 0xd800 &&
        codePoint <= 0xdbff &&
        index + 1 < text.length
      ) {
        const next = text.charCodeAt(index + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
          index += 1;
        }
      }

      if (codePoint < 0x80) {
        bytes.push(codePoint);
      } else if (codePoint < 0x800) {
        bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
      } else if (codePoint < 0x10000) {
        bytes.push(
          0xe0 | (codePoint >> 12),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f),
        );
      } else {
        bytes.push(
          0xf0 | (codePoint >> 18),
          0x80 | ((codePoint >> 12) & 0x3f),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f),
        );
      }
    }

    return new Uint8Array(bytes);
  }
}

export function installCryptoPolyfill() {
  if (!globalThis.crypto) {
    globalThis.crypto = {};
  }

  if (typeof globalThis.crypto.getRandomValues !== 'function') {
    globalThis.crypto.getRandomValues = (typedArray) =>
      Crypto.getRandomValues(typedArray);
  }

  if (!globalThis.crypto.subtle) {
    if (Platform.OS === 'web') {
      // expo-crypto's web digest delegates to crypto.subtle, so wrapping it
      // here would recurse forever. Browsers withhold crypto.subtle on
      // insecure origins (plain http on a non-localhost host), but PKCE only
      // needs a SHA-256 digest, which we can compute in JavaScript.
      globalThis.crypto.subtle = {
        digest: async (algorithm, data) => {
          const name =
            typeof algorithm === 'string' ? algorithm : algorithm?.name;

          if (String(name).toUpperCase().replace('-', '') !== 'SHA256') {
            throw new Error(`Unsupported digest algorithm: ${name}`);
          }

          const bytes =
            data instanceof Uint8Array ? data : new Uint8Array(data);

          return sha256Bytes(bytes).buffer;
        },
      };
    } else {
      globalThis.crypto.subtle = {
        digest: async (_algorithm, data) => {
          const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
          return Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
        },
      };
    }
  }

  if (typeof globalThis.TextEncoder === 'undefined') {
    globalThis.TextEncoder = SimpleTextEncoder;
  }
}
