import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  Stack,
  Chip,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  AlertTitle,
  CircularProgress,
} from '@mui/material';
import {
  HourglassTop,
  CheckCircle,
  Celebration,
  Cancel,
  Timer,
  LocationOn,
  Layers,
  NotificationsActive,
} from '@mui/icons-material';
import EmptyState from '../components/EmptyState';

function WaitlistStatus() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [status, setStatus] = useState('loading'); // 'loading' | 'empty' | 'waiting' | 'offered' | 'confirmed' | 'cancelled'
  const [offerCountdown, setOfferCountdown] = useState(300);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [waitlistData, setWaitlistData] = useState(null);
  const [loading, setLoading] = useState(true);

  const zoneId = searchParams.get('zone');

  // Load waitlist from API
  useEffect(() => {
    loadWaitlist();
  }, [user]);

  const loadWaitlist = async () => {
    try {
      setLoading(true);
      const userEmail = user?.email || user?.username;
      if (!zoneId) {
        setStatus('empty');
        setLoading(false);
        return;
      }

      const res = await api.get('/waitlist', { params: { zone_id: zoneId, user_id: userEmail } });
      const data = res.data;

      if (data && data.position) {
        // Get zone info
        let zoneName = zoneId;
        let floor = '-';
        try {
          const zonesRes = await api.get('/zones', { params: { zone_id: zoneId } });
          const zones = zonesRes.data.zones || [];
          const zone = zones.find(z => z.zoneId === zoneId) || zones[0];
          if (zone) {
            zoneName = zone.zoneName || zone.zone_name || zoneId;
            floor = zone.floor || '-';
          }
        } catch (e) { /* use fallback */ }

        setWaitlistData({
          zone: zoneName,
          floor,
          position: data.position,
          totalInQueue: data.total || data.position,
          status: data.status || 'waiting',
        });

        if (data.status === 'offered') {
          setStatus('offered');
        } else {
          setStatus('waiting');
        }
      } else {
        setStatus('empty');
      }
    } catch (e) {
      // 404 means not in waitlist
      if (e.response?.status === 404) {
        setStatus('empty');
      } else {
        console.error(e);
        setStatus('empty');
      }
    } finally {
      setLoading(false);
    }
  };

  // Poll for position updates every 15 seconds
  useEffect(() => {
    if (status !== 'waiting' && status !== 'offered') return;
    const interval = setInterval(() => {
      loadWaitlist();
    }, 15000);
    return () => clearInterval(interval);
  }, [status]);

  // Countdown for offer window
  useEffect(() => {
    if (status !== 'offered') return;
    const interval = setInterval(() => {
      setOfferCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setStatus('waiting');
          toast.error('Offer expired. Back in queue.');
          return 300;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const handleConfirm = async () => {
    try {
      const userEmail = user?.email || user?.username;
      await api.post('/waitlist', {
        action: 'confirm',
        zone_id: zoneId,
        user_id: userEmail,
      });
      setStatus('confirmed');
      toast.success('Booking confirmed from waitlist!');
      setTimeout(() => navigate('/bookings'), 2000);
    } catch (e) {
      console.error(e);
      toast.error('Failed to confirm. Please try again.');
    }
  };

  const handleCancel = async () => {
    try {
      const userEmail = user?.email || user?.username;
      await api.delete('/waitlist', {
        data: { zone_id: zoneId, user_id: userEmail }
      });
      setShowCancelDialog(false);
      setStatus('cancelled');
      toast('You left the waitlist');
      setTimeout(() => navigate('/dashboard'), 1500);
    } catch (e) {
      console.error(e);
      toast.error('Failed to leave waitlist');
    }
  };

  const position = waitlistData?.position || 1;
  const totalInQueue = waitlistData?.totalInQueue || 1;
  const progressPercent = Math.round(((totalInQueue - position + 1) / totalInQueue) * 100);
  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  // Empty state — not in any waitlist
  if (status === 'empty') {
    return (
      <Box sx={{ maxWidth: 600, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
        <EmptyState
          type="bookings"
          title="Not in any waitlist"
          subtitle="You haven't joined a waitlist for any zone. When a zone is full, you can join the waitlist from the dashboard."
          actionLabel="Go to Dashboard"
          onAction={() => navigate('/dashboard')}
        />
      </Box>
    );
  }

  // Confirmed state
  if (status === 'confirmed') {
    return (
      <Box sx={{ maxWidth: 500, mx: 'auto', px: 2, py: 8, textAlign: 'center' }}>
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <CheckCircle sx={{ fontSize: 72, color: '#00c9a7', mb: 2 }} />
          <Typography variant="h5" fontWeight={700}>Booking Confirmed!</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Redirecting to your bookings...</Typography>
        </motion.div>
      </Box>
    );
  }

  // Cancelled state
  if (status === 'cancelled') {
    return (
      <Box sx={{ maxWidth: 500, mx: 'auto', px: 2, py: 8, textAlign: 'center' }}>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Typography variant="h5" fontWeight={700} sx={{ mb: 1 }}>Waitlist Left</Typography>
          <Typography variant="body2" color="text.secondary">Redirecting to dashboard...</Typography>
        </motion.div>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 600, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Waitlist Status</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>You're in the queue for a parking slot</Typography>
      </motion.div>

      {/* Zone info */}
      {waitlistData && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <LocationOn sx={{ color: 'primary.main' }} />
                <Box>
                  <Typography variant="body1" fontWeight={700}>{waitlistData.zone}</Typography>
                  <Stack direction="row" spacing={1}>
                    <Chip icon={<Layers sx={{ fontSize: 12 }} />} label={waitlistData.floor} size="small" variant="outlined" sx={{ fontSize: '0.65rem', height: 20 }} />
                  </Stack>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Waiting State */}
      {status === 'waiting' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 3, textAlign: 'center' }}>
              <HourglassTop sx={{ fontSize: 48, color: 'warning.main', mb: 1 }} />
              <Typography variant="h2" fontWeight={700} color="primary.main">#{position}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Your position in queue</Typography>

              {/* Progress */}
              <Box sx={{ mb: 3 }}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">Queue progress</Typography>
                  <Typography variant="caption" fontWeight={600}>{position} of {totalInQueue}</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={progressPercent} sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 4 } }} />
              </Box>

              {/* Estimated wait */}
              <Card variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 3 }}>
                <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center">
                  <Timer sx={{ color: 'text.secondary' }} />
                  <Box>
                    <Typography variant="body2" fontWeight={600}>~{Math.max(5, position * 5)} minutes estimated</Typography>
                    <Typography variant="caption" color="text.secondary">We'll notify you when a slot opens</Typography>
                  </Box>
                </Stack>
              </Card>

              {/* Info */}
              <Alert severity="info" sx={{ textAlign: 'left', borderRadius: 2, mb: 2 }}>
                <AlertTitle sx={{ fontWeight: 600 }}>How it works</AlertTitle>
                <Typography variant="caption">
                  When a slot becomes available, you'll get a notification. You'll have <strong>5 minutes</strong> to confirm your booking. If you don't confirm, the slot goes to the next person.
                </Typography>
              </Alert>

              <Button variant="outlined" color="error" onClick={() => setShowCancelDialog(true)} startIcon={<Cancel />} sx={{ borderRadius: 2, textTransform: 'none' }}>
                Leave Waitlist
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Offered State */}
      {status === 'offered' && (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
          <Card sx={{ mb: 3, border: '2px solid', borderColor: 'success.main' }}>
            <CardContent sx={{ p: 3, textAlign: 'center' }}>
              <Celebration sx={{ fontSize: 48, color: '#ffc107', mb: 1 }} />
              <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>A Slot is Available!</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Confirm within the time limit to secure your spot</Typography>

              {/* Countdown */}
              <Box sx={{ mb: 3, p: 2, borderRadius: 2, bgcolor: offerCountdown < 60 ? 'rgba(255,68,68,0.06)' : 'action.hover' }}>
                <Typography variant="caption" color="text.secondary">Time to confirm</Typography>
                <Typography variant="h3" fontWeight={700} sx={{ fontFamily: 'monospace', color: offerCountdown < 60 ? 'error.main' : 'text.primary' }}>
                  {formatTime(offerCountdown)}
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={(offerCountdown / 300) * 100}
                  sx={{ height: 6, borderRadius: 3, mt: 1.5, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { borderRadius: 3, bgcolor: offerCountdown < 60 ? 'error.main' : 'success.main' } }}
                />
              </Box>

              {/* Slot details from API */}
              <Card variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 3, textAlign: 'left' }}>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Zone</Typography><Typography variant="caption" fontWeight={600}>{waitlistData?.zone}</Typography></Stack>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Floor</Typography><Typography variant="caption" fontWeight={600}>{waitlistData?.floor}</Typography></Stack>
                </Stack>
              </Card>

              <Stack spacing={1.5}>
                <Button variant="contained" color="success" fullWidth size="large" onClick={handleConfirm} startIcon={<CheckCircle />} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, py: 1.5 }}>
                  Confirm Booking
                </Button>
                <Button variant="outlined" color="error" fullWidth onClick={() => setShowCancelDialog(true)} sx={{ borderRadius: 2, textTransform: 'none' }}>
                  Decline & Leave Queue
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Notification preference */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <NotificationsActive sx={{ color: 'primary.main', fontSize: 20 }} />
              <Box>
                <Typography variant="body2" fontWeight={600}>Notifications enabled</Typography>
                <Typography variant="caption" color="text.secondary">You'll be alerted when a slot opens</Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </motion.div>

      {/* Cancel Dialog */}
      <Dialog open={showCancelDialog} onClose={() => setShowCancelDialog(false)} PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Leave Waitlist?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">You'll lose your position (#{position}) in the queue. You'll need to rejoin from the beginning.</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setShowCancelDialog(false)} sx={{ textTransform: 'none' }}>Stay in Queue</Button>
          <Button variant="contained" color="error" onClick={handleCancel} sx={{ borderRadius: 2, textTransform: 'none' }}>Yes, Leave</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default WaitlistStatus;
