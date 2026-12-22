/**
 * Elevation tokens.
 *
 * Dark mode relies on neutral surface contrast and subtle borders, so cards
 * carry no shadow. Light mode uses soft, low-opacity shadows.
 */
export function createShadows(mode) {
  if (mode === 'dark') {
    return {
      card: {},
      interactive: {},
      floating: {
        elevation: 6,
        shadowColor: '#000000',
        shadowOpacity: 0.45,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
    };
  }

  return {
    card: {
      elevation: 1,
      shadowColor: '#17211A',
      shadowOpacity: 0.04,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    interactive: {
      elevation: 2,
      shadowColor: '#17211A',
      shadowOpacity: 0.06,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    floating: {
      elevation: 6,
      shadowColor: '#17211A',
      shadowOpacity: 0.12,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
    },
  };
}
