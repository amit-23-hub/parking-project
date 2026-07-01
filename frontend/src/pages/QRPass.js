import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import QRCode from 'react-qr-code';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../App';
import {
  Box,
  Typography,
  Button,
  Stack,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  CircularProgress,
  TextField,
  MenuItem,
  Alert,
} from '@mui/material';
import {
  Download,
  Navigation,
  Cancel,
  LocalParking,
  Layers,
  EventSeat,
  CalendarToday,
  Schedule,
  Timer,
  Info,
  MoreTime,
} from '@mui/icons-material';
import { getArrivalGuidance } from '../utils/earlyArrival';

function QRPass() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showExtendDialog, setShowExtendDialog] = useState(false);
  const [extendMinutes, setExtendMinutes] = useState(30);
  const [extending, setExtending] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState('');
  const [timerStatus, setTimerStatus] = useState('active');
  const [progressPercent, setProgressPercent] = useState(100);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const qrRef = useRef(null);

  useEffect(() => { loadBooking(); }, [bookingId]);

  const loadBooking = async () => {
    try {
      const userEmail = user?.email || user?.username;
      const res = await api.get('/bookings', { params: { user_id: userEmail } });
      const bookings = res.data.bookings || [];

      let found = null;
      if (bookingId === 'latest') {
        // Get most recent active booking
        found = bookings.find(b => b.status === 'confirmed' || b.status === 'checked-in');
      } else {
        found = bookings.find(b => b.bookingId === bookingId);
      }

      if (found) {
        setBooking({
          bookingId: found.bookingId,
          userId: found.userId,
          status: found.status,
          slotId: found.slotId || `slot-${found.slotNumber || 1}`,
          slotNumber: found.slotNumber || found.slot || 1,
          zoneName: found.zoneName || found.zone_name || found.zoneId || 'Zone',
          floor: found.floor || 'Ground',
          date: found.startTime ? new Date(found.startTime).toLocaleDateString('en-IN') : '-',
          startTime: found.startTime ? new Date(found.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
          endTime: found.endTime ? new Date(found.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
          validFrom: found.startTime,
          validTo: found.endTime,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const qrData = booking ? JSON.stringify({
    bookingId: booking.bookingId,
    userId: booking.userId,
    slotId: booking.slotId,
    validFrom: booking.validFrom,
    validTo: booking.validTo,
  }) : '';

  useEffect(() => {
    if (!booking || !booking.validFrom || !booking.validTo) return;
    const totalDuration = new Date(booking.validTo) - new Date(booking.validFrom);

    const updateCountdown = () => {
      const now = new Date();
      const end = new Date(booking.validTo);
      const diff = end - now;

      if (diff <= 0) {
        setTimeRemaining('00:00:00');
        setTimerStatus('expired');
        setProgressPercent(0);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeRemaining(
        `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      );

      setProgressPercent(Math.max(0, (diff / totalDuration) * 100));

      if (diff < 30 * 60 * 1000) {
        setTimerStatus('expiring');
      } else {
        setTimerStatus('active');
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [booking]);

  const handleDownload = () => {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg || !booking) return;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const svgData = new XMLSerializer().serializeToString(svg);
    const qrImg = new Image();

    qrImg.onload = () => {
      const qrSize = 200;
      const padding = 40;
      const width = 420;
      const headerHeight = 80;
      const detailsHeight = 180;
      const footerHeight = 40;
      const height = headerHeight + padding + qrSize + padding + detailsHeight + footerHeight;

      canvas.width = width;
      canvas.height = height;

      // Background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // Header background
      ctx.fillStyle = '#1a237e';
      ctx.fillRect(0, 0, width, headerHeight);

      // Header text
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('PARK SYNC', width / 2, 35);
      ctx.font = '12px Arial';
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillText('PARKING PASS', width / 2, 58);

      // QR Code (centered)
      const qrX = (width - qrSize) / 2;
      const qrY = headerHeight + padding;
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // "Scan at entry gate" text
      ctx.fillStyle = '#666666';
      ctx.font = '11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Scan at entry gate', width / 2, qrY + qrSize + 18);

      // Divider line
      const detailsStartY = qrY + qrSize + 35;
      ctx.strokeStyle = '#e0e0e0';
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(30, detailsStartY);
      ctx.lineTo(width - 30, detailsStartY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Booking details
      ctx.textAlign = 'left';
      const leftCol = 50;
      const rightCol = width / 2 + 20;
      let y = detailsStartY + 30;
      const lineHeight = 40;

      // Helper to draw label + value
      const drawField = (x, yPos, label, value) => {
        ctx.fillStyle = '#999999';
        ctx.font = '10px Arial';
        ctx.fillText(label, x, yPos);
        ctx.fillStyle = '#333333';
        ctx.font = 'bold 14px Arial';
        ctx.fillText(value, x, yPos + 16);
      };

      drawField(leftCol, y, 'ZONE', booking.zoneName);
      drawField(rightCol, y, 'DATE', booking.date);
      y += lineHeight;
      drawField(leftCol, y, 'FLOOR', booking.floor);
      drawField(rightCol, y, 'TIME IN', booking.startTime);
      y += lineHeight;
      drawField(leftCol, y, 'SLOT', `#${booking.slotNumber}`);
      drawField(rightCol, y, 'TIME OUT', booking.endTime);
      y += lineHeight;

      // Booking ID
      ctx.fillStyle = '#999999';
      ctx.font = '10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('BOOKING ID', width / 2, y + 10);
      ctx.fillStyle = '#1a237e';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(booking.bookingId, width / 2, y + 28);

      // Footer
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, height - footerHeight, width, footerHeight);
      ctx.fillStyle = '#999999';
      ctx.font = '10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Show this pass at the parking gate for entry & exit', width / 2, height - 15);

      // Download
      const link = document.createElement('a');
      link.download = `parking-pass-${bookingId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    qrImg.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const handleCancelBooking = () => {
    setShowCancelDialog(false);
    navigate('/dashboard');
  };

  const handleExtendBooking = async () => {
    if (!booking || !extendMinutes) return;
    setExtending(true);
    try {
      const res = await api.post('/bookings', {
        action: 'extend',
        booking_id: booking.bookingId,
        extend_minutes: extendMinutes,
      });
      const data = res.data || {};
      setShowExtendDialog(false);
      loadBooking();
      const cost = data.extra_cost || 0;
      toast.success(`Extended by ${extendMinutes} min. Extra charge: ₹${cost}`);
    } catch (e) {
      console.error(e);
      toast.error(e.response?.data?.error || 'Failed to extend booking');
    } finally {
      setExtending(false);
    }
  };

  const timerColor = timerStatus === 'expiring' ? '#f44336' : timerStatus === 'expired' ? '#9e9e9e' : '#1a237e';

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  if (!booking) return (
    <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>No Active Booking</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Book a parking slot to get your QR pass.</Typography>
      <Button variant="contained" onClick={() => navigate('/dashboard')} sx={{ borderRadius: 2, textTransform: 'none' }}>Go to Dashboard</Button>
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: '80vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        py: 4,
        px: 2,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={{ width: '100%', maxWidth: 420 }}
      >
        {/* Pass Card */}
        <Box
          sx={{
            borderRadius: 4,
            overflow: 'hidden',
            boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            backgroundColor: (theme) => theme.palette.background.paper,
          }}
        >
          {/* Header Section */}
          <Box
            sx={{
              background: 'linear-gradient(135deg, #1a237e 0%, #0097a7 100%)',
              px: 4,
              py: 3.5,
              textAlign: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Decorative circle */}
            <Box
              sx={{
                position: 'absolute',
                top: -30,
                right: -30,
                width: 100,
                height: 100,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.08)',
              }}
            />
            <Typography variant="h6" sx={{ color: '#fff', fontWeight: 700, mb: 0.5 }}>
              🅿️ PARK SYNC
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: 'rgba(255,255,255,0.8)',
                letterSpacing: 3,
                fontWeight: 600,
                fontSize: '0.75rem',
              }}
            >
              PARKING PASS
            </Typography>
          </Box>

          {/* Dotted tear-off separator */}
          <Box
            sx={{
              position: 'relative',
              height: 24,
              display: 'flex',
              alignItems: 'center',
              '&::before': {
                content: '""',
                position: 'absolute',
                left: -12,
                width: 24,
                height: 24,
                borderRadius: '50%',
                backgroundColor: (theme) => theme.palette.background.default,
              },
              '&::after': {
                content: '""',
                position: 'absolute',
                right: -12,
                width: 24,
                height: 24,
                borderRadius: '50%',
                backgroundColor: (theme) => theme.palette.background.default,
              },
            }}
          >
            <Box
              sx={{
                width: '100%',
                borderTop: '2px dashed',
                borderColor: 'divider',
                mx: 3,
              }}
            />
          </Box>

          {/* QR Code Section */}
          <Box sx={{ px: 4, py: 3, textAlign: 'center' }}>
            <Box
              ref={qrRef}
              sx={{
                display: 'inline-flex',
                p: 2,
                borderRadius: 3,
                border: '2px solid',
                borderColor: 'divider',
                backgroundColor: '#fff',
              }}
            >
              <QRCode value={qrData} size={180} level="H" />
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2, fontWeight: 500 }}>
              Scan at entry gate
            </Typography>

            {/* Arrival Guidance */}
            {(() => {
              const guidance = getArrivalGuidance(booking.validFrom);
              return (
                <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'rgba(80,144,211,0.08)', display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                  <Info sx={{ fontSize: 16, color: 'primary.main', mt: 0.2 }} />
                  <Box>
                    <Typography variant="caption" fontWeight={600} color="primary.main">
                      Gate opens: {guidance.gateOpens}
                    </Typography>
                    <Typography variant="caption" display="block" color="text.secondary">
                      Arrive between {guidance.arriveWindow} for smooth entry
                    </Typography>
                  </Box>
                </Box>
              );
            })()}
          </Box>

          {/* Details Section */}
          <Box sx={{ px: 4, pb: 3 }}>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 2.5,
                p: 2.5,
                borderRadius: 3,
                backgroundColor: (theme) => theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.03)' : '#f8f9fa',
              }}
            >
              <DetailItem icon={<LocalParking sx={{ fontSize: 18 }} />} label="Zone" value={booking.zoneName} />
              <DetailItem icon={<CalendarToday sx={{ fontSize: 18 }} />} label="Date" value={booking.date} />
              <DetailItem icon={<Layers sx={{ fontSize: 18 }} />} label="Floor" value={booking.floor} />
              <DetailItem icon={<Schedule sx={{ fontSize: 18 }} />} label="Time In" value={booking.startTime} />
              <DetailItem icon={<EventSeat sx={{ fontSize: 18 }} />} label="Slot" value={`#${booking.slotNumber}`} />
              <DetailItem icon={<Schedule sx={{ fontSize: 18 }} />} label="Time Out" value={booking.endTime} />
            </Box>
          </Box>

          {/* Countdown Timer Section */}
          <Box sx={{ px: 4, pb: 3 }}>
            <Box
              sx={{
                p: 2.5,
                borderRadius: 3,
                border: '1px solid',
                borderColor: timerStatus === 'expiring' ? 'error.main' : 'divider',
                backgroundColor: timerStatus === 'expiring' ? 'rgba(244,67,54,0.05)' : 'transparent',
                textAlign: 'center',
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" sx={{ mb: 1.5 }}>
                <Timer sx={{ fontSize: 18, color: timerColor }} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: timerColor }}>
                  {timerStatus === 'expired' ? 'Pass Expired' : timerStatus === 'expiring' ? 'Expiring Soon!' : 'Valid for'}
                </Typography>
              </Stack>
              <Typography
                variant="h4"
                sx={{
                  fontWeight: 700,
                  fontFamily: 'monospace',
                  color: timerColor,
                  letterSpacing: 2,
                  mb: 1.5,
                }}
              >
                {timeRemaining}
              </Typography>
              <LinearProgress
                variant="determinate"
                value={progressPercent}
                sx={{
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: 'rgba(0,0,0,0.06)',
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 3,
                    backgroundColor: timerColor,
                    transition: 'transform 1s linear',
                  },
                }}
              />
            </Box>
          </Box>

          {/* Action Buttons */}
          <Box sx={{ px: 4, pb: 4 }}>
            <Stack spacing={1.5}>
              <Button
                variant="contained"
                fullWidth
                startIcon={<Download />}
                onClick={handleDownload}
                sx={{
                  py: 1.3,
                  borderRadius: 2,
                  fontWeight: 600,
                }}
              >
                Download Pass
              </Button>
              <Button
                variant="contained"
                color="secondary"
                fullWidth
                startIcon={<Navigation />}
                onClick={() => navigate(`/navigate/${bookingId}`)}
                sx={{
                  py: 1.3,
                  borderRadius: 2,
                  fontWeight: 600,
                }}
              >
                Navigate to Slot
              </Button>
              <Button
                variant="contained"
                color="warning"
                fullWidth
                startIcon={<MoreTime />}
                onClick={() => setShowExtendDialog(true)}
                sx={{
                  py: 1.3,
                  borderRadius: 2,
                  fontWeight: 600,
                  color: '#fff',
                }}
              >
                Extend Booking
              </Button>
              {booking.status === 'confirmed' && (
              <Button
                variant="outlined"
                color="error"
                fullWidth
                startIcon={<Cancel />}
                onClick={() => setShowCancelDialog(true)}
                sx={{
                  py: 1.3,
                  borderRadius: 2,
                  fontWeight: 600,
                }}
              >
                Cancel Booking
              </Button>
              )}
            </Stack>
          </Box>
        </Box>
      </motion.div>

      {/* Cancel Dialog */}
      <Dialog
        open={showCancelDialog}
        onClose={() => setShowCancelDialog(false)}
        PaperProps={{ sx: { borderRadius: 4, p: 1 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Cancel Booking?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to cancel this booking? This action cannot be undone and your slot will be released.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setShowCancelDialog(false)} sx={{ fontWeight: 600 }}>
            Keep Booking
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleCancelBooking}
            sx={{ fontWeight: 600, borderRadius: 2 }}
          >
            Yes, Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* Extend Dialog */}
      <Dialog
        open={showExtendDialog}
        onClose={() => setShowExtendDialog(false)}
        PaperProps={{ sx: { borderRadius: 4, p: 1, maxWidth: 400 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Extend Booking</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Extend your parking time. You'll be charged per-minute at the zone's hourly rate.
          </Typography>

          <TextField
            select
            fullWidth
            label="Extend by"
            value={extendMinutes}
            onChange={(e) => setExtendMinutes(Number(e.target.value))}
            size="small"
            sx={{ mb: 2 }}
          >
            <MenuItem value={15}>15 minutes</MenuItem>
            <MenuItem value={30}>30 minutes</MenuItem>
            <MenuItem value={45}>45 minutes</MenuItem>
            <MenuItem value={60}>1 hour</MenuItem>
            <MenuItem value={90}>1.5 hours</MenuItem>
            <MenuItem value={120}>2 hours</MenuItem>
            <MenuItem value={180}>3 hours</MenuItem>
            <MenuItem value={240}>4 hours</MenuItem>
          </TextField>

          <Alert severity="info" sx={{ borderRadius: 2 }}>
            <Typography variant="caption">
              <strong>How it works:</strong> Extension cost is calculated per-minute based on the zone's hourly rate. The extra charge will be deducted from your wallet. You'll receive a confirmation email.
            </Typography>
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setShowExtendDialog(false)} sx={{ fontWeight: 600, textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={handleExtendBooking}
            disabled={extending}
            sx={{ fontWeight: 600, borderRadius: 2, textTransform: 'none', color: '#fff' }}
          >
            {extending ? <CircularProgress size={20} sx={{ color: '#fff' }} /> : `Extend ${extendMinutes} min`}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

// Detail item component
function DetailItem({ icon, label, value }) {
  return (
    <Box>
      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 0.3 }}>
        <Box sx={{ color: 'text.secondary' }}>{icon}</Box>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
          {label}
        </Typography>
      </Stack>
      <Typography variant="body1" sx={{ fontWeight: 700, pl: 3 }}>
        {value}
      </Typography>
    </Box>
  );
}

export default QRPass;
