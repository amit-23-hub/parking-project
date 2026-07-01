import { Box, Typography, Button } from '@mui/material';
import { motion } from 'framer-motion';
import {
  EventBusy,
  CheckCircleOutlined,
  SearchOff,
  HourglassEmpty,
} from '@mui/icons-material';

const iconMap = {
  bookings: <EventBusy sx={{ fontSize: 80, color: 'text.secondary', opacity: 0.4 }} />,
  alerts: <CheckCircleOutlined sx={{ fontSize: 80, color: 'success.main', opacity: 0.6 }} />,
  search: <SearchOff sx={{ fontSize: 80, color: 'text.secondary', opacity: 0.4 }} />,
  waitlist: <HourglassEmpty sx={{ fontSize: 80, color: 'warning.main', opacity: 0.5 }} />,
};

/**
 * Empty state component for when there's no data to show.
 *
 * @param {string} type - One of: bookings, alerts, search, waitlist
 * @param {string} title - Main message
 * @param {string} subtitle - Secondary message
 * @param {string} actionLabel - Optional button label
 * @param {function} onAction - Optional button click handler
 */
function EmptyState({ type = 'bookings', title, subtitle, actionLabel, onAction }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          py: 8,
          px: 3,
          textAlign: 'center',
        }}
      >
        {iconMap[type] || iconMap.bookings}

        <Typography variant="h6" fontWeight={600} sx={{ mt: 3, mb: 1 }}>
          {title}
        </Typography>

        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 360 }}>
            {subtitle}
          </Typography>
        )}

        {actionLabel && onAction && (
          <Button
            variant="contained"
            onClick={onAction}
            sx={{ borderRadius: 2, px: 4, py: 1.2 }}
          >
            {actionLabel}
          </Button>
        )}
      </Box>
    </motion.div>
  );
}

export default EmptyState;
