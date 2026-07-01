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
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  CalendarToday,
  Schedule,
  CurrencyRupee,
  QrCode2,
  Cancel,
  Navigation,
  ContentCopy,
} from '@mui/icons-material';
import { BookingHistorySkeleton } from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';

const statusConfig = {
  confirmed: { label: 'Confirmed', color: 'info' },
  'checked-in': { label: 'Checked In', color: 'success' },
  completed: { label: 'Completed', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'default' },
  'no-show': { label: 'No Show', color: 'error' },
};

const fadeUp = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } };
const stagger = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };

function MyBookings() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(0);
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

  const activeBookings = bookings.filter(b => b.status === 'confirmed' || b.status === 'checked-in');
  const pastBookings = bookings.filter(b => b.status === 'completed' || b.status === 'cancelled' || b.status === 'no-show');
  const displayedBookings = tab === 0 ? activeBookings : pastBookings;

  const handleCancel = async (bookingId) => {
    const booking = bookings.find(b => b.bookingId === bookingId);
    if (!booking) return;
    try {
      await api.delete(`/bookings/${bookingId}`, { data: { booking_id: bookingId, user_id: user?.email || user?.username } });
      setCancelId(null);
      toast.success('Booking cancelled. Refund added to wallet.');
      loadBookings();
    } catch (e) {
      console.error(e);
      toast.error('Failed to cancel booking');
    }
  };

  if (loading) return <BookingHistorySkeleton />;

  return (
    <Box sx={{ maxWidth: 900, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>My Bookings</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Manage your active and past parking bookings</Typography>
      </motion.div>

      {/* Tabs */}
      <Card sx={{ mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Tab label={`Active (${activeBookings.length})`} sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab label={`Past (${pastBookings.length})`} sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>
      </Card>

      {/* Bookings List */}
      {displayedBookings.length === 0 ? (
        <EmptyState
          type={tab === 0 ? 'bookings' : 'search'}
          title={tab === 0 ? 'No active bookings' : 'No past bookings'}
          subtitle={tab === 0 ? 'Book a parking slot to see it here.' : 'Your completed bookings will appear here.'}
          actionLabel={tab === 0 ? 'Book a Slot' : undefined}
          onAction={tab === 0 ? () => navigate('/booking/z1') : undefined}
        />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show">
          <Stack spacing={2}>
            {displayedBookings.map((booking) => {
              const config = statusConfig[booking.status] || { label: booking.status, color: 'default' };
              const isActive = booking.status === 'confirmed' || booking.status === 'checked-in';
              const zoneName = booking.zoneName || booking.zone_name || booking.zoneId || 'Zone';
              const startTimeStr = booking.startTime ? new Date(booking.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
              const endTimeStr = booking.endTime ? new Date(booking.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
              const dateStr = booking.startTime ? new Date(booking.startTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '-';
              const amount = Number(booking.amount || booking.cost || 0);

              return (
                <motion.div key={booking.bookingId} variants={fadeUp}>
                  <Card sx={{ '&:hover': { boxShadow: '0 4px 16px rgba(0,0,0,0.08)' } }}>
                    <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                      {/* Header */}
                      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                        <Box>
                          <Typography variant="body1" fontWeight={700}>{zoneName} · Slot #{booking.slotNumber || booking.slot || '-'}</Typography>
                          <Typography variant="caption" color="text.secondary" component="span">{booking.bookingId}</Typography>
                          <Tooltip title="Copy Booking ID" arrow>
                            <IconButton
                              size="small"
                              onClick={() => { navigator.clipboard.writeText(booking.bookingId); toast.success('Booking ID copied!'); }}
                              sx={{ ml: 0.5, p: 0.3 }}
                            >
                              <ContentCopy sx={{ fontSize: 12, color: 'text.secondary' }} />
                            </IconButton>
                          </Tooltip>
                        </Box>
                        <Chip label={config.label} size="small" color={config.color} sx={{ fontWeight: 600, fontSize: '0.65rem' }} />
                      </Stack>

                      {/* Details */}
                      <Stack direction="row" spacing={3} flexWrap="wrap" sx={{ mb: 2 }}>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <CalendarToday sx={{ fontSize: 14, color: 'text.secondary' }} />
                          <Typography variant="caption">{dateStr}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Schedule sx={{ fontSize: 14, color: 'text.secondary' }} />
                          <Typography variant="caption">{startTimeStr} – {endTimeStr}</Typography>
                        </Stack>
                        {amount > 0 && (
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <CurrencyRupee sx={{ fontSize: 14, color: 'text.secondary' }} />
                            <Typography variant="caption" fontWeight={600}>₹{amount}</Typography>
                          </Stack>
                        )}
                      </Stack>

                      {/* Actions */}
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        {isActive && (
                          <>
                            <Button size="small" variant="contained" startIcon={<QrCode2 />} onClick={() => navigate(`/qr-pass/${booking.bookingId}`)} sx={{ borderRadius: 2, textTransform: 'none' }}>View QR</Button>
                            <Button size="small" variant="outlined" startIcon={<Navigation />} onClick={() => navigate(`/navigate/${booking.bookingId}`)} sx={{ borderRadius: 2, textTransform: 'none' }}>Navigate</Button>
                            <Button size="small" variant="outlined" color="error" startIcon={<Cancel />} onClick={() => setCancelId(booking.bookingId)} sx={{ borderRadius: 2, textTransform: 'none' }}>Cancel</Button>
                          </>
                        )}
                      </Stack>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </Stack>
        </motion.div>
      )}

      {/* Cancel Dialog */}
      <Dialog open={Boolean(cancelId)} onClose={() => setCancelId(null)} PaperProps={{ sx: { borderRadius: 4, p: 1, maxWidth: 400 } }}>
        {cancelId && (() => {
          const booking = bookings.find(b => b.bookingId === cancelId);
          if (!booking) return null;
          const amount = Number(booking.amount || booking.cost || 0);
          const zoneName = booking.zoneName || booking.zone_name || booking.zoneId || 'Zone';
          const startTimeStr = booking.startTime ? new Date(booking.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
          const endTimeStr = booking.endTime ? new Date(booking.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-';
          const dateStr = booking.startTime ? new Date(booking.startTime).toLocaleDateString('en-IN') : '-';
          return (
            <>
              <DialogTitle sx={{ fontWeight: 700 }}>Cancel Booking?</DialogTitle>
              <DialogContent>
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover', mb: 2 }}>
                  <Typography variant="body2" fontWeight={600}>{zoneName} · Slot #{booking.slotNumber || '-'}</Typography>
                  <Typography variant="caption" color="text.secondary">{dateStr} · {startTimeStr} – {endTimeStr}</Typography>
                </Box>
                {amount > 0 && (
                  <Stack spacing={1} sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Booking amount</Typography>
                      <Typography variant="body2">₹{amount}</Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">Refund will be added to your wallet based on cancellation policy.</Typography>
                  </Stack>
                )}
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={() => setCancelId(null)} sx={{ fontWeight: 600, textTransform: 'none' }}>Keep Booking</Button>
                <Button variant="contained" color="error" onClick={() => handleCancel(cancelId)} sx={{ fontWeight: 600, borderRadius: 2, textTransform: 'none' }}>Confirm Cancel</Button>
              </DialogActions>
            </>
          );
        })()}
      </Dialog>
    </Box>
  );
}

export default MyBookings;
