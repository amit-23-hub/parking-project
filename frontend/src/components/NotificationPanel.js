import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  IconButton,
  Badge,
  Popover,
  Stack,
  Button,
  Divider,
  Chip,
} from '@mui/material';
import {
  NotificationsOutlined,
  DoneAll,
  Schedule,
  CheckCircle,
  Warning,
  Gavel,
  AccountBalanceWallet,
  ConfirmationNumber,
  Stars,
  Info,
} from '@mui/icons-material';
import {
  subscribeToNotifications,
  getNotificationState,
  markAsRead,
  markAllAsRead,
  getTypeConfig,
  formatNotificationTime,
} from '../utils/notifications';

const iconMap = {
  schedule: <Schedule sx={{ fontSize: 18 }} />,
  check_circle: <CheckCircle sx={{ fontSize: 18 }} />,
  warning: <Warning sx={{ fontSize: 18 }} />,
  gavel: <Gavel sx={{ fontSize: 18 }} />,
  account_balance_wallet: <AccountBalanceWallet sx={{ fontSize: 18 }} />,
  confirmation_number: <ConfirmationNumber sx={{ fontSize: 18 }} />,
  stars: <Stars sx={{ fontSize: 18 }} />,
  info: <Info sx={{ fontSize: 18 }} />,
};

function NotificationPanel() {
  const [anchorEl, setAnchorEl] = useState(null);
  const [state, setState] = useState(getNotificationState());

  useEffect(() => {
    const unsubscribe = subscribeToNotifications(setState);
    return unsubscribe;
  }, []);

  const open = Boolean(anchorEl);

  return (
    <>
      <IconButton size="small" onClick={(e) => setAnchorEl(e.currentTarget)} sx={{ color: 'text.secondary' }}>
        <Badge badgeContent={state.unreadCount} color="error" max={9}>
          <NotificationsOutlined />
        </Badge>
      </IconButton>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: { width: 360, maxHeight: 480, borderRadius: 3, mt: 1 },
        }}
      >
        {/* Header */}
        <Box sx={{ px: 2.5, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle1" fontWeight={700}>Notifications</Typography>
          {state.unreadCount > 0 && (
            <Button
              size="small"
              startIcon={<DoneAll sx={{ fontSize: 14 }} />}
              onClick={markAllAsRead}
              sx={{ textTransform: 'none', fontSize: '0.75rem' }}
            >
              Mark all read
            </Button>
          )}
        </Box>
        <Divider />

        {/* Notifications list */}
        <Box sx={{ maxHeight: 380, overflowY: 'auto' }}>
          {state.notifications.length === 0 ? (
            <Box sx={{ py: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No notifications</Typography>
            </Box>
          ) : (
            <Stack>
              {state.notifications.map((notif) => {
                const config = getTypeConfig(notif.type);
                return (
                  <Box
                    key={notif.id}
                    onClick={() => markAsRead(notif.id)}
                    sx={{
                      px: 2.5,
                      py: 1.5,
                      cursor: 'pointer',
                      bgcolor: notif.read ? 'transparent' : 'action.hover',
                      borderLeft: notif.read ? '3px solid transparent' : `3px solid ${config.color}`,
                      transition: 'background-color 0.15s',
                      '&:hover': { bgcolor: 'action.selected' },
                    }}
                  >
                    <Stack direction="row" spacing={1.5} alignItems="flex-start">
                      <Box sx={{ color: config.color, mt: 0.3 }}>
                        {iconMap[config.icon] || iconMap.info}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={notif.read ? 400 : 600} noWrap>
                          {notif.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                          {notif.body}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', mt: 0.3, display: 'block' }}>
                          {formatNotificationTime(notif.time)}
                        </Typography>
                      </Box>
                      {!notif.read && (
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: config.color, mt: 0.8, flexShrink: 0 }} />
                      )}
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </Popover>
    </>
  );
}

export default NotificationPanel;
