import { useEffect } from 'react';
import { Platform } from 'react-native';

const STYLE_ID = 'walk-america-autofill-styles';

/**
 * Overrides the browser's autofill highlight.
 *
 * Chrome, Safari and Firefox paint their own background and text color over
 * an input as soon as a saved password (or address) is selected. On a dark
 * surface that reads as a white box around the text, so replace it with the
 * app's input surface and text colors for the active theme.
 */
export function useWebAutofillStyles(colors) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    let style = document.getElementById(STYLE_ID);

    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

    const background = colors.surfaceInset;
    const text = colors.text;

    style.textContent = `
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 1000px ${background} inset !important;
        box-shadow: 0 0 0 1000px ${background} inset !important;
        -webkit-text-fill-color: ${text} !important;
        caret-color: ${text} !important;
        transition: background-color 600000s 0s, color 600000s 0s !important;
      }

      input:autofill,
      input:autofill:hover,
      input:autofill:focus,
      input:autofill:active {
        background-color: ${background} !important;
        color: ${text} !important;
        filter: none !important;
      }
    `;
  }, [colors]);
}
