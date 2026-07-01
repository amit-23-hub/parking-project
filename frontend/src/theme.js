import { createTheme } from '@mui/material/styles';

/**
 * PARK SYNC MUI Theme
 *
 * Light mode: Clean white/grey professional look.
 * Dark mode: Spotify/VS Code style — pure charcoal greys, warm orange accent.
 * NO blue tints in dark mode.
 */
export function getTheme(mode = 'light') {
  const isDark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? '#60a5fa' : '#1a237e',
        light: isDark ? '#93c5fd' : '#534bae',
        dark: isDark ? '#3b82f6' : '#000051',
        contrastText: '#ffffff',
      },
      secondary: {
        main: isDark ? '#00c9a7' : '#00bcd4',
        light: isDark ? '#33d4b8' : '#62efff',
        dark: isDark ? '#009e84' : '#008ba3',
        contrastText: isDark ? '#1a1a1a' : '#000000',
      },
      success: {
        main: isDark ? '#00c9a7' : '#4caf50',
        light: isDark ? '#33d4b8' : '#80e27e',
        dark: isDark ? '#009e84' : '#087f23',
      },
      warning: {
        main: isDark ? '#ffc107' : '#ff9800',
        light: isDark ? '#ffd54f' : '#ffc947',
        dark: isDark ? '#c79100' : '#c66900',
      },
      error: {
        main: isDark ? '#ff4444' : '#f44336',
        light: isDark ? '#ff6666' : '#ff7961',
        dark: isDark ? '#cc3636' : '#ba000d',
      },
      info: {
        main: isDark ? '#8b5cf6' : '#2196f3',
      },
      background: {
        default: isDark ? '#2d2d2d' : '#f5f7fa',
        paper: isDark ? '#3a3a3a' : '#ffffff',
      },
      text: {
        primary: isDark ? '#f5f5f5' : '#1a1a2e',
        secondary: isDark ? '#b0b0b0' : '#5f6368',
      },
      divider: isDark ? '#4a4a4a' : 'rgba(0, 0, 0, 0.12)',
      action: {
        hover: isDark ? 'rgba(96, 165, 250, 0.06)' : 'rgba(0, 0, 0, 0.04)',
        selected: isDark ? 'rgba(96, 165, 250, 0.1)' : 'rgba(0, 0, 0, 0.08)',
      },
    },
    typography: {
      fontFamily: "'Inter', sans-serif",
      h1: { fontWeight: 700, fontSize: '2.5rem', lineHeight: 1.2 },
      h2: { fontWeight: 700, fontSize: '2rem', lineHeight: 1.3 },
      h3: { fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.3 },
      h4: { fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.4 },
      h5: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.4 },
      h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
      body1: { fontWeight: 400, fontSize: '1rem', lineHeight: 1.6 },
      body2: { fontWeight: 400, fontSize: '0.875rem', lineHeight: 1.6 },
      button: { fontWeight: 600, textTransform: 'none' },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            padding: '10px 24px',
            boxShadow: isDark
              ? '0 2px 8px rgba(0, 0, 0, 0.3)'
              : '0 2px 8px rgba(26, 35, 126, 0.15)',
            transition: 'all 0.2s ease-in-out',
            '&:hover': {
              transform: 'translateY(-1px)',
              boxShadow: isDark
                ? '0 4px 16px rgba(96, 165, 250, 0.25)'
                : '0 4px 16px rgba(26, 35, 126, 0.25)',
            },
          },
          containedPrimary: {
            background: isDark
              ? 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)'
              : 'linear-gradient(135deg, #1a237e 0%, #283593 100%)',
            '&:hover': {
              background: isDark
                ? 'linear-gradient(135deg, #93c5fd 0%, #60a5fa 100%)'
                : 'linear-gradient(135deg, #283593 0%, #3949ab 100%)',
            },
          },
          containedSecondary: {
            background: isDark
              ? 'linear-gradient(135deg, #00c9a7 0%, #009e84 100%)'
              : 'linear-gradient(135deg, #00bcd4 0%, #0097a7 100%)',
            color: isDark ? '#1a1a1a' : undefined,
            '&:hover': {
              background: isDark
                ? 'linear-gradient(135deg, #33d4b8 0%, #00c9a7 100%)'
                : 'linear-gradient(135deg, #0097a7 0%, #00838f 100%)',
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 16,
            border: isDark ? '1px solid #4a4a4a' : 'none',
            backgroundColor: isDark ? '#3a3a3a' : '#ffffff',
            boxShadow: isDark
              ? '0 2px 12px rgba(0, 0, 0, 0.3)'
              : '0 4px 20px rgba(0, 0, 0, 0.08)',
            transition: 'transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out, border-color 0.2s ease-in-out',
            '&:hover': {
              transform: 'translateY(-4px)',
              backgroundColor: isDark ? '#444444' : undefined,
              borderColor: isDark ? '#60a5fa' : 'transparent',
              boxShadow: isDark
                ? '0 8px 24px rgba(0, 0, 0, 0.4)'
                : '0 8px 32px rgba(0, 0, 0, 0.12)',
            },
          },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: {
          root: {
            '& .MuiOutlinedInput-root': {
              borderRadius: 12,
              backgroundColor: isDark ? '#333333' : undefined,
              '& fieldset': {
                borderColor: isDark ? '#4a4a4a' : undefined,
              },
              '&:hover fieldset': {
                borderColor: isDark ? '#60a5fa' : undefined,
              },
              '&.Mui-focused fieldset': {
                borderColor: isDark ? '#60a5fa' : undefined,
              },
            },
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            backgroundColor: isDark ? '#333333' : undefined,
            '& fieldset': {
              borderColor: isDark ? '#4a4a4a' : undefined,
            },
            '&:hover fieldset': {
              borderColor: isDark ? '#60a5fa' : undefined,
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            borderRadius: 16,
            backgroundColor: isDark ? '#3a3a3a' : undefined,
            backgroundImage: 'none',
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 8, fontWeight: 500 },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: isDark ? '#2d2d2d' : undefined,
            borderBottom: isDark ? '1px solid #4a4a4a' : undefined,
            boxShadow: isDark
              ? '0 1px 4px rgba(0, 0, 0, 0.4)'
              : '0 2px 12px rgba(0, 0, 0, 0.08)',
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: isDark ? '#1a1a1a' : undefined,
            borderRight: isDark ? '1px solid #333333' : undefined,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 20,
            backgroundColor: isDark ? '#3a3a3a' : undefined,
            border: isDark ? '1px solid #4a4a4a' : undefined,
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            borderRadius: 8,
            fontSize: '0.8rem',
            backgroundColor: isDark ? '#444444' : undefined,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottomColor: isDark ? '#4a4a4a' : undefined,
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: isDark ? '#4a4a4a' : undefined,
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            backgroundColor: isDark ? '#3a3a3a' : undefined,
            border: isDark ? '1px solid #4a4a4a' : undefined,
          },
        },
      },
      MuiTableRow: {
        styleOverrides: {
          root: {
            '&:hover': {
              backgroundColor: isDark ? '#444444' : undefined,
            },
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            '&.Mui-selected': {
              color: isDark ? '#60a5fa' : undefined,
            },
          },
        },
      },
      MuiTabs: {
        styleOverrides: {
          indicator: {
            backgroundColor: isDark ? '#60a5fa' : undefined,
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            '&.Mui-selected': {
              backgroundColor: isDark ? 'rgba(96, 165, 250, 0.12)' : undefined,
              color: isDark ? '#60a5fa' : undefined,
              '&:hover': {
                backgroundColor: isDark ? 'rgba(96, 165, 250, 0.18)' : undefined,
              },
            },
          },
        },
      },
    },
  });
}
