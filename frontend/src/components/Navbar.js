import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Box,
  Menu,
  MenuItem,
  Avatar,
  Divider,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useMediaQuery,
  useTheme,
  Tooltip,
} from '@mui/material';
import {
  Menu as MenuIcon,
  DarkMode,
  LightMode,
  Dashboard,
  LocalParking,
  AttachMoney,
  Map,
  TrendingUp,
  Notifications,
  Security,
  QrCodeScanner,
  History,
  HourglassTop,
  HelpOutline,
  Person,
  Settings,
  Logout,
  ConfirmationNumber,
} from '@mui/icons-material';
import { useAuth } from '../App';

function Navbar({ isAdmin, onLogout, theme, toggleTheme }) {
  const navigate = useNavigate();
  const location = useLocation();
  const muiTheme = useTheme();
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));
  const { user } = useAuth();

  const [anchorEl, setAnchorEl] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const userMenuOpen = Boolean(anchorEl);

  const handleUserMenuOpen = (event) => setAnchorEl(event.currentTarget);
  const handleUserMenuClose = () => setAnchorEl(null);

  const handleLogout = () => {
    handleUserMenuClose();
    if (onLogout) onLogout();
    navigate('/');
  };

  const handleNavigation = (path) => {
    navigate(path);
    setDrawerOpen(false);
  };

  const adminLinks = [
    { label: 'Dashboard', path: '/admin', icon: <Dashboard /> },
    { label: 'Zones', path: '/admin', icon: <LocalParking />, exact: true },
    { label: 'Pricing', path: '/admin/pricing', icon: <AttachMoney /> },
    { label: 'Heatmap', path: '/admin/heatmap', icon: <Map /> },
    { label: 'Revenue', path: '/admin/revenue', icon: <TrendingUp /> },
    { label: 'Alerts', path: '/admin/alerts', icon: <Notifications /> },
    { label: 'Security', path: '/admin/security', icon: <Security /> },
    { label: 'Scanner', path: '/scanner', icon: <QrCodeScanner /> },
  ];

  const userLinks = [
    { label: 'Dashboard', path: '/dashboard', icon: <Dashboard /> },
    { label: 'My Bookings', path: '/dashboard', icon: <ConfirmationNumber /> },
    { label: 'History', path: '/history', icon: <History /> },
    { label: 'Waitlist', path: '/waitlist', icon: <HourglassTop /> },
    { label: 'Help', path: '/help', icon: <HelpOutline /> },
  ];

  const navLinks = isAdmin ? adminLinks : userLinks;

  const isActive = (path) => {
    return location.pathname === path;
  };

  const userEmail = user?.email || user?.username || 'user@example.com';
  const userName = userEmail.split('@')[0];
  const avatarLetter = userName.charAt(0).toUpperCase();

  return (
    <>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          backdropFilter: 'blur(20px)',
          backgroundColor: theme === 'light'
            ? 'rgba(255, 255, 255, 0.85)'
            : 'rgba(30, 30, 30, 0.9)',
          borderBottom: '1px solid',
          borderColor: theme === 'light' ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)',
        }}
      >
        <Toolbar sx={{ px: { xs: 2, md: 4 } }}>
          {/* Mobile hamburger */}
          {isMobile && (
            <IconButton
              edge="start"
              onClick={() => setDrawerOpen(true)}
              sx={{ mr: 1, color: 'text.primary' }}
              aria-label="Open navigation menu"
            >
              <MenuIcon />
            </IconButton>
          )}

          {/* Logo */}
          <Typography
            variant="h6"
            sx={{
              fontWeight: 700,
              cursor: 'pointer',
              color: 'primary.main',
              mr: 4,
              flexShrink: 0,
            }}
            onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}
          >
            🅿️ PARK SYNC
          </Typography>

          {/* Desktop Navigation Links */}
          {!isMobile && (
            <Box sx={{ display: 'flex', gap: 0.5, flex: 1, justifyContent: 'center' }}>
              {navLinks.map((link) => (
                <Button
                  key={link.label}
                  startIcon={link.icon}
                  onClick={() => handleNavigation(link.path)}
                  size="small"
                  sx={{
                    px: 2,
                    py: 1,
                    borderRadius: 2,
                    color: isActive(link.path) ? 'primary.main' : 'text.secondary',
                    fontWeight: isActive(link.path) ? 600 : 500,
                    backgroundColor: isActive(link.path)
                      ? theme === 'light' ? 'rgba(26, 35, 126, 0.08)' : 'rgba(26, 35, 126, 0.2)'
                      : 'transparent',
                    borderBottom: isActive(link.path) ? '2px solid' : '2px solid transparent',
                    borderColor: isActive(link.path) ? 'primary.main' : 'transparent',
                    borderRadius: isActive(link.path) ? '8px 8px 0 0' : 2,
                    textTransform: 'none',
                    fontSize: '0.85rem',
                    '&:hover': {
                      backgroundColor: theme === 'light'
                        ? 'rgba(26, 35, 126, 0.05)'
                        : 'rgba(255, 255, 255, 0.05)',
                    },
                  }}
                >
                  {link.label}
                </Button>
              ))}
            </Box>
          )}

          {/* Spacer for mobile */}
          {isMobile && <Box sx={{ flex: 1 }} />}

          {/* Right side: Theme toggle + User avatar */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title={theme === 'light' ? 'Dark mode' : 'Light mode'}>
              <IconButton
                onClick={toggleTheme}
                sx={{ color: 'text.primary' }}
                aria-label="Toggle theme"
              >
                {theme === 'light' ? <DarkMode /> : <LightMode />}
              </IconButton>
            </Tooltip>

            <Tooltip title="Account">
              <IconButton
                onClick={handleUserMenuOpen}
                sx={{ p: 0.5 }}
                aria-label="Open user menu"
              >
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    bgcolor: 'primary.main',
                    fontSize: '0.9rem',
                    fontWeight: 600,
                  }}
                >
                  {avatarLetter}
                </Avatar>
              </IconButton>
            </Tooltip>
          </Box>

          {/* User Dropdown Menu */}
          <Menu
            anchorEl={anchorEl}
            open={userMenuOpen}
            onClose={handleUserMenuClose}
            onClick={handleUserMenuClose}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            slotProps={{
              paper: {
                sx: {
                  mt: 1.5,
                  minWidth: 220,
                  borderRadius: 3,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
                },
              },
            }}
          >
            {/* User info header */}
            <Box sx={{ px: 2, py: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                {userName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {userEmail}
              </Typography>
            </Box>
            <Divider />
            <MenuItem onClick={() => { handleUserMenuClose(); navigate('/profile'); }}>
              <ListItemIcon><Person fontSize="small" /></ListItemIcon>
              <ListItemText>Profile</ListItemText>
            </MenuItem>
            <MenuItem onClick={() => { handleUserMenuClose(); navigate('/settings'); }}>
              <ListItemIcon><Settings fontSize="small" /></ListItemIcon>
              <ListItemText>Settings</ListItemText>
            </MenuItem>
            <Divider />
            <MenuItem onClick={handleLogout} sx={{ color: 'error.main' }}>
              <ListItemIcon><Logout fontSize="small" color="error" /></ListItemIcon>
              <ListItemText>Logout</ListItemText>
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Toolbar spacer (so content isn't hidden behind fixed AppBar) */}
      <Toolbar />

      {/* Mobile Drawer */}
      <Drawer
        anchor="left"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: 280,
              borderRadius: '0 20px 20px 0',
              pt: 2,
            },
          },
        }}
      >
        {/* Drawer header */}
        <Box sx={{ px: 3, py: 2, mb: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, color: 'primary.main' }}>
            🅿️ PARK SYNC
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {isAdmin ? 'Admin Panel' : 'User Dashboard'}
          </Typography>
        </Box>
        <Divider />

        {/* Navigation links */}
        <List sx={{ px: 1, py: 2 }}>
          {navLinks.map((link) => (
            <ListItem key={link.label} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={() => handleNavigation(link.path)}
                selected={isActive(link.path)}
                sx={{
                  borderRadius: 2,
                  '&.Mui-selected': {
                    backgroundColor: theme === 'light'
                      ? 'rgba(26, 35, 126, 0.08)'
                      : 'rgba(26, 35, 126, 0.2)',
                    '&:hover': {
                      backgroundColor: theme === 'light'
                        ? 'rgba(26, 35, 126, 0.12)'
                        : 'rgba(26, 35, 126, 0.25)',
                    },
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 40,
                    color: isActive(link.path) ? 'primary.main' : 'text.secondary',
                  }}
                >
                  {link.icon}
                </ListItemIcon>
                <ListItemText
                  primary={link.label}
                  primaryTypographyProps={{
                    fontWeight: isActive(link.path) ? 600 : 400,
                    color: isActive(link.path) ? 'primary.main' : 'text.primary',
                  }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>

        <Divider />

        {/* Drawer footer actions */}
        <List sx={{ px: 1, py: 1 }}>
          <ListItem disablePadding>
            <ListItemButton onClick={toggleTheme} sx={{ borderRadius: 2 }}>
              <ListItemIcon sx={{ minWidth: 40 }}>
                {theme === 'light' ? <DarkMode /> : <LightMode />}
              </ListItemIcon>
              <ListItemText primary={theme === 'light' ? 'Dark Mode' : 'Light Mode'} />
            </ListItemButton>
          </ListItem>
          <ListItem disablePadding>
            <ListItemButton onClick={handleLogout} sx={{ borderRadius: 2, color: 'error.main' }}>
              <ListItemIcon sx={{ minWidth: 40 }}>
                <Logout color="error" />
              </ListItemIcon>
              <ListItemText
                primary="Logout"
                primaryTypographyProps={{ color: 'error.main' }}
              />
            </ListItemButton>
          </ListItem>
        </List>
      </Drawer>
    </>
  );
}

export default Navbar;
