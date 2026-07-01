import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Box, Typography } from '@mui/material';
import { CheckCircle } from '@mui/icons-material';
import confetti from 'canvas-confetti';

/**
 * Booking confirmation celebration screen.
 * Shows confetti + checkmark animation, then calls onComplete after 3 seconds.
 *
 * @param {{ bookingId: string, zone: string, slot: string, onComplete: function }} props
 */
function BookingConfirmation({ bookingId, zone, slot, onComplete }) {
  useEffect(() => {
    // Fire confetti
    const duration = 2000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        colors: ['#1a237e', '#00bcd4', '#4caf50', '#ff9800'],
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        colors: ['#1a237e', '#00bcd4', '#4caf50', '#ff9800'],
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    frame();

    // Auto-redirect after 3 seconds
    const timer = setTimeout(() => {
      if (onComplete) onComplete();
    }, 3000);

    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
        textAlign: 'center',
        px: 3,
      }}
    >
      {/* Animated checkmark */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
      >
        <Box
          sx={{
            width: 120,
            height: 120,
            borderRadius: '50%',
            bgcolor: 'rgba(76, 175, 80, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 3,
          }}
        >
          <CheckCircle sx={{ fontSize: 80, color: '#4caf50' }} />
        </Box>
      </motion.div>

      {/* Text */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <Typography variant="h4" fontWeight={700} sx={{ mb: 1 }}>
          Booking Confirmed!
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 1 }}>
          {zone} · {slot}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Redirecting to your parking pass...
        </Typography>
      </motion.div>
    </Box>
  );
}

export default BookingConfirmation;
