import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../App';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Chip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  CircularProgress,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  CalendarToday,
  Schedule,
  Timer,
  CurrencyRupee,
  QrCode2,
  Cancel,
  Info,
  ContentCopy,
} from '@mui/icons-material';
import { BookingHistorySkeleton } from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import { calculateCancellationRefund, formatTimeUntil } from '../utils/refundPolicy';

const statusConfig = {
  confirmed: { label: 'Confirmed', color: 'info' },
  'checked-in': { label: 'Checked In', color: 'warning' },
  completed: { label: 'Completed', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'default' },
  'no-show': { label: 'No Show', color: 'error' },
};

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

function BookingHistory() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelId, setCancelId] = useState(null);

  useEffect(() => { loadBookings(); }, []);

  const loadBookings = async () => {
    try {
      const res = await api.get('/bookings', { params: { user_id: user?.email || user?.username } });
      setBookings(res.data.bookings || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (bookingId) => {
    const booking = bookings.find(b => b.bookingId === bookingId);
    if (!booking) return;
    try {
      const res = await api.delete(`/bookings/${bookingId}`, {
        data: { booking_id: bookingId, user_id: user?.email || user?.username }
      });
      const refundAmount = res.data.refund_amount || 0;
      setCancelId(null);
      toast.success(`Booking cancelled. ₹${refundAmount} refunded to your wallet.`);
      loadBookings();
    } catch (e) {
      console.error(e);
      toast.error('Failed to cancel booking');
    }
  };

  const isActive = (status) => status === 'confirmed' || status === 'checked-in';

  if (loading) {
    return <BookingHistorySkeleton />;
  }

  if (bookings.length === 0) {
    return (
      <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
        <EmptyState
          type="bookings"
          title="No bookings yet"
          subtitle="You haven't made any parking bookings. Find a zone and book your first slot!"
          actionLabel="Book your first slot"
          onAction={() => navigate('/dashboard')}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 4 }, py: 4 }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h4" fontWeight={700} sx={{ mb: 0.5 }}>
          Booking History
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          View all your past and current bookings
        </Typography>
      </motion.div>

      <motion.div variants={containerVariants} initial="hidden" animate="show">
        <Stack spacing={2}>
          {bookings.map((booking) => {
            const status = booking.status || 'confirmed';
            const config = statusConfig[status] || { label: status, color: 'default' };
            const zoneName = booking.zoneName || booking.zone_name || booking.zoneId || 'Zone';
            const slotNumber = booking.slotNumber || booking.slot || '-';
            const startTimeStr = booking.startTime ? new Date(booking.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
            const endTimeStr = booking.endTime ? new Date(booking.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
            const dateStr = booking.startTime ? new Date(booking.startTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
            const amount = Number(booking.amount || booking.cost || 0);

            // Calculate duration
            let duration = '-';
            if (booking.startTime && booking.endTime) {
              const start = new Date(booking.startTime);
              const end = new Date(booking.endTime);
              const hrs = Math.round((end - start) / 3600000);
              duration = `${hrs} hr${hrs !== 1 ? 's' : ''}`;
            }

            return (
              <motion.div key={booking.bookingId} variants={itemVariants}>
                <Card
                  sx={{
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: '0 6px 20px rgba(0,0,0,0.1)',
                    },
                  }}
                >
                  <CardContent sx={{ p: 3 }}>
                    {/* Top: Zone + Status */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Box>
                        <Typography variant="h6" fontWeight={700}>
                          {zoneName}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" component="span">
                          Slot #{slotNumber} · {booking.bookingId}
                        </Typography>
                        <Tooltip title="Copy Booking ID" arrow>
                          <IconButton
                            size="small"
                            onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(booking.bookingId); toast.success('Booking ID copied!'); }}
                            sx={{ ml: 0.5, p: 0.3 }}
                          >
                            <ContentCopy sx={{ fontSize: 14, color: 'text.secondary' }} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                      <Chip
                        label={config.label}
                        color={config.color}
                        size="small"
                        sx={{ fontWeight: 600 }}
                      />
                    </Box>

                    {/* Details row */}
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={{ xs: 1, sm: 3 }}
                      sx={{ mb: 2 }}
                    >
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <CalendarToday sx={{ fontSize: 16, color: 'text.secondary' }} />
                        <Typography variant="body2">{dateStr}</Typography>
                      </Stack>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Schedule sx={{ fontSize: 16, color: 'text.secondary' }} />
                        <Typography variant="body2">{startTimeStr} – {endTimeStr}</Typography>
                      </Stack>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Timer sx={{ fontSize: 16, color: 'text.secondary' }} />
                        <Typography variant="body2">{duration}</Typography>
                      </Stack>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <CurrencyRupee sx={{ fontSize: 16, color: 'text.secondary' }} />
                        <Typography variant="body2" fontWeight={600}>
                          {status === 'cancelled' ? '—' : `₹${amount}`}
                        </Typography>
                      </Stack>
                    </Stack>

                    {/* Actions */}
                    {isActive(status) && (
                      <Stack direction="row" spacing={1.5}>
                        <Button
                          variant="contained"
                          size="small"
                          startIcon={<QrCode2 />}
                          onClick={() => navigate(`/qr-pass/${booking.bookingId}`)}
                          sx={{ borderRadius: 2, textTransform: 'none' }}
                        >
                          View QR
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          size="small"
                          startIcon={<Cancel />}
                          onClick={() => setCancelId(booking.bookingId)}
                          sx={{ borderRadius: 2, textTransform: 'none' }}
                        >
                          Cancel
                        </Button>
                      </Stack>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </Stack>
      </motion.div>

      {/* Cancel Dialog with Refund Details */}
      <Dialog
        open={Boolean(cancelId)}
        onClose={() => setCancelId(null)}
        PaperProps={{ sx: { borderRadius: 4, p: 1, maxWidth: 420 } }}
      >
        {cancelId && (() => {
          const booking = bookings.find(b => b.bookingId === cancelId);
          if (!booking) return null;
          const amount = Number(booking.amount || booking.cost || 0);
          const zoneName = booking.zoneName || booking.zone_name || booking.zoneId || 'Zone';
          const slotNumber = booking.slotNumber || booking.slot || '-';
          const startTimeStr = booking.startTime ? new Date(booking.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
          const endTimeStr = booking.endTime ? new Date(booking.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
          const dateStr = booking.startTime ? new Date(booking.startTime).toLocaleDateString('en-IN') : '-';

          const refund = calculateCancellationRefund(booking.startTime, amount);

          return (
            <>
              <DialogTitle sx={{ fontWeight: 700 }}>Cancel Booking?</DialogTitle>
              <DialogContent>
                {/* Booking details */}
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover', mb: 2 }}>
                  <Typography variant="body2" fontWeight={600}>{zoneName} · Slot #{slotNumber}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {dateStr} · {startTimeStr} – {endTimeStr}
                  </Typography>
                </Box>

                {/* Time until start */}
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                  <Timer sx={{ fontSize: 18, color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary">
                    {refund.minutesUntilStart > 0
                      ? `Starts in ${formatTimeUntil(refund.minutesUntilStart)}`
                      : 'Booking has already started'}
                  </Typography>
                </Stack>

                <Divider sx={{ my: 2 }} />

                {/* Refund breakdown */}
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                  Refund Breakdown
                </Typography>
                <Stack spacing={1}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Original amount</Typography>
                    <Typography variant="body2">₹{refund.originalAmount}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">Refund tier</Typography>
                    <Chip label={`${refund.refundPercent}%`} size="small" color={refund.refundPercent >= 75 ? 'success' : refund.refundPercent >= 50 ? 'warning' : 'error'} sx={{ fontWeight: 700, fontSize: '0.75rem' }} />
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">Cancellation policy</Typography>
                    <Typography variant="caption" color="text.secondary">{refund.tier}</Typography>
                  </Box>
                  <Divider />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body1" fontWeight={700}>Refund to wallet</Typography>
                    <Typography variant="body1" fontWeight={700} color="success.main">₹{refund.refundAmount}</Typography>
                  </Box>
                  {refund.deductionAmount > 0 && (
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" color="text.secondary">Deduction</Typography>
                      <Typography variant="caption" color="error.main">-₹{refund.deductionAmount}</Typography>
                    </Box>
                  )}
                </Stack>

                {/* Info note */}
                <Box sx={{ display: 'flex', gap: 1, mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'rgba(80,144,211,0.08)' }}>
                  <Info sx={{ fontSize: 16, color: 'primary.main', mt: 0.2 }} />
                  <Typography variant="caption" color="text.secondary">
                    Refund will be credited to your PARK SYNC wallet instantly.
                  </Typography>
                </Box>
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2.5 }}>
                <Button onClick={() => setCancelId(null)} sx={{ fontWeight: 600 }}>Keep Booking</Button>
                <Button
                  variant="contained"
                  color="error"
                  onClick={() => handleCancel(cancelId)}
                  sx={{ fontWeight: 600, borderRadius: 2 }}
                >
                  Confirm Cancellation
                </Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>
    </Box>
  );
}

export default BookingHistory;
