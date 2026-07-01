import { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  TextField,
  Stack,
  Chip,
  Alert,
  AlertTitle,
  ToggleButtonGroup,
  ToggleButton,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  InputAdornment,
} from '@mui/material';
import {
  CameraAlt,
  Edit,
  Login as LoginIcon,
  Logout as LogoutIcon,
  Search,
  Stop,
  Replay,
  CheckCircle,
  Warning,
  ContentPaste,
} from '@mui/icons-material';
import api from '../services/api';

function QRScanner() {
  const [inputMode, setInputMode] = useState('scan');
  const [actionMode, setActionMode] = useState('entry');
  const [scanning, setScanning] = useState(false);
  const [manualId, setManualId] = useState('');
  const [booking, setBooking] = useState(null);
  const [result, setResult] = useState(null);
  const [recentScans, setRecentScans] = useState(() => {
    // Load scan history from localStorage on mount
    try {
      const saved = localStorage.getItem('gate_scan_history');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const html5QrRef = useRef(null);

  // Persist scan history to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('gate_scan_history', JSON.stringify(recentScans));
    } catch {}
  }, [recentScans]);

  // Also load scan history from backend bookings on mount (entry/exit records)
  useEffect(() => {
    const loadScanHistory = async () => {
      try {
        const res = await api.get('/bookings', { params: { user_id: 'all' } });
        const bookings = res.data.bookings || [];

        // Build scan records from bookings that have entry or exit scanned
        const backendScans = [];
        bookings.forEach(b => {
          if (b.entryScanned && b.entryTime) {
            backendScans.push({
              id: `entry-${b.bookingId}`,
              time: new Date(b.entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              date: new Date(b.entryTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
              bookingId: b.bookingId,
              user: b.userId || '-',
              zone: b.zoneName || b.zone_name || b.zoneId || '-',
              action: 'Entry',
              status: 'Success',
              timestamp: new Date(b.entryTime).getTime(),
            });
          }
          if (b.exitScanned && b.exitTime) {
            const hasOverstay = Number(b.overstayPenalty || 0) > 0;
            backendScans.push({
              id: `exit-${b.bookingId}`,
              time: new Date(b.exitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              date: new Date(b.exitTime).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
              bookingId: b.bookingId,
              user: b.userId || '-',
              zone: b.zoneName || b.zone_name || b.zoneId || '-',
              action: 'Exit',
              status: hasOverstay ? 'Overstay' : 'Success',
              timestamp: new Date(b.exitTime).getTime(),
            });
          }
        });

        // Sort by timestamp descending (most recent first) and keep last 50
        backendScans.sort((a, b) => b.timestamp - a.timestamp);

        if (backendScans.length > 0) {
          setRecentScans(backendScans.slice(0, 50));
        }
      } catch (e) {
        console.error('Failed to load scan history:', e);
      }
    };
    loadScanHistory();
  }, []);

  const startScanner = async () => {
    setResult(null);
    setBooking(null);
    setScanning(true);
    try {
      // Clean up any previous instance
      if (html5QrRef.current) {
        try { await html5QrRef.current.stop(); } catch {}
        html5QrRef.current = null;
      }
      // Clear the reader div
      const readerEl = document.getElementById('qr-reader');
      if (readerEl) readerEl.innerHTML = '';

      const html5Qr = new Html5Qrcode('qr-reader');
      html5QrRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
        (decodedText) => { handleQRResult(decodedText); stopScanner(); },
        () => {}
      );
    } catch (err) {
      console.error('Camera error:', err);
      toast.error('Camera access denied or not available. Please allow camera permission.');
      setScanning(false);
    }
  };

  const stopScanner = async () => {
    if (html5QrRef.current) {
      try {
        const state = html5QrRef.current.getState();
        if (state === 2) { // SCANNING state
          await html5QrRef.current.stop();
        }
      } catch {}
      try { html5QrRef.current.clear(); } catch {}
      html5QrRef.current = null;
    }
    setScanning(false);
  };

  const handleQRResult = (text) => {
    try {
      const data = JSON.parse(text);
      if (data.bookingId) {
        lookupBooking(data.bookingId);
      } else {
        toast.error('Invalid QR code');
      }
    } catch {
      // Maybe it's just a plain booking ID string
      if (text.startsWith('BK-')) {
        lookupBooking(text);
      } else {
        toast.error('Could not read QR code');
      }
    }
  };

  const lookupBooking = async (bookingId) => {
    try {
      const res = await api.get('/bookings', { params: { user_id: 'all' } });
      const bookings = res.data.bookings || [];
      const found = bookings.find(b => b.bookingId === bookingId);
      if (found) {
        setBooking({
          bookingId: found.bookingId,
          userName: found.userId,
          email: found.userId,
          vehicle: '-',
          zone: found.zoneName || found.zone_name || found.zoneId || 'Zone',
          slot: `#${found.slotNumber || found.slot || '-'}`,
          floor: found.floor || 'Ground',
          startTime: found.startTime ? new Date(found.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
          endTime: found.endTime ? new Date(found.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
          date: found.startTime ? new Date(found.startTime).toLocaleDateString('en-IN') : '-',
          status: found.status,
        });
        setResult(null);
      } else {
        setBooking(null);
        toast.error(`Booking "${bookingId}" not found`);
      }
    } catch (e) {
      toast.error('Failed to lookup booking');
    }
  };

  const handleManualSearch = (e) => {
    e.preventDefault();
    if (!manualId.trim()) return;
    lookupBooking(manualId.trim());
  };

  const handleMarkEntry = async () => {
    if (!booking) return;
    try {
      await api.post('/bookings', { action: 'scan_entry', booking_id: booking.bookingId });
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      setResult({ type: 'entry_success', data: { ...booking, entryTime: now } });
      setRecentScans(prev => [{ id: `entry-${Date.now()}`, time: now, date: dateStr, bookingId: booking.bookingId, user: booking.userName, zone: booking.zone, action: 'Entry', status: 'Success', timestamp: Date.now() }, ...prev.slice(0, 49)]);
      setBooking(null);
      toast.success('Entry recorded — gate open ✅');
    } catch (e) {
      toast.error('Failed to record entry');
    }
  };

  const handleMarkExit = async () => {
    if (!booking) return;
    try {
      const res = await api.post('/bookings', { action: 'scan_exit', booking_id: booking.bookingId });
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const data = res.data || {};
      const overstayMins = data.overstay_minutes || 0;
      const penalty = data.penalty || 0;
      const actualMins = data.actual_minutes || 0;
      const earlyRefund = data.early_exit_refund || 0;
      const hasOverstay = overstayMins > 0;
      const durationText = actualMins >= 60 ? `${Math.floor(actualMins / 60)}h ${Math.round(actualMins % 60)}m` : `${Math.round(actualMins)} min`;

      setResult({
        type: 'exit_success',
        data: { ...booking, exitTime: now, duration: durationText, amount: penalty + earlyRefund, overstay: hasOverstay, penalty, earlyRefund },
      });
      const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      setRecentScans(prev => [{ id: `exit-${Date.now()}`, time: now, date: dateStr, bookingId: booking.bookingId, user: booking.userName, zone: booking.zone, action: 'Exit', status: hasOverstay ? 'Overstay' : 'Success', timestamp: Date.now() }, ...prev.slice(0, 49)]);
      setBooking(null);
      if (hasOverstay) {
        toast.success(`Exit recorded — Overstay penalty ₹${penalty}`);
      } else if (earlyRefund > 0) {
        toast.success(`Exit recorded — Early exit refund ₹${earlyRefund} to wallet`);
      } else {
        toast.success('Exit recorded ✅');
      }
    } catch (e) {
      console.error(e);
      toast.error(e.response?.data?.error || 'Failed to record exit');
    }
  };

  const reset = () => { setBooking(null); setResult(null); setManualId(''); };

  useEffect(() => { return () => { stopScanner(); }; }, []);

  return (
    <Box sx={{ maxWidth: 700, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Gate Scanner</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Process vehicle entry and exit</Typography>
      </motion.div>

      {/* Entry/Exit Toggle */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
          <ToggleButtonGroup value={actionMode} exclusive onChange={(_, v) => { if (v) { setActionMode(v); reset(); } }} fullWidth size="small">
            <ToggleButton value="entry" sx={{ py: 1.2, fontWeight: 600, textTransform: 'none', gap: 1 }}>
              <LoginIcon fontSize="small" /> ENTRY
            </ToggleButton>
            <ToggleButton value="exit" sx={{ py: 1.2, fontWeight: 600, textTransform: 'none', gap: 1 }}>
              <LogoutIcon fontSize="small" /> EXIT
            </ToggleButton>
          </ToggleButtonGroup>
        </CardContent>
      </Card>

      {/* Input Mode Toggle */}
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Chip icon={<CameraAlt />} label="Scan QR" onClick={() => { setInputMode('scan'); reset(); }} color={inputMode === 'scan' ? 'primary' : 'default'} variant={inputMode === 'scan' ? 'filled' : 'outlined'} sx={{ fontWeight: 600 }} />
        <Chip icon={<Edit />} label="Enter Booking ID" onClick={() => { setInputMode('manual'); reset(); stopScanner(); }} color={inputMode === 'manual' ? 'primary' : 'default'} variant={inputMode === 'manual' ? 'filled' : 'outlined'} sx={{ fontWeight: 600 }} />
      </Stack>

      {/* Scanner / Manual Input */}
      {!booking && !result && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              {inputMode === 'scan' ? (
                <>
                  <Box sx={{ position: 'relative', width: '100%', minHeight: 280, borderRadius: 2, overflow: 'hidden', bgcolor: '#000', mb: 2 }}>
                    <Box id="qr-reader" sx={{ width: '100%', minHeight: 280 }} />
                    {!scanning && (
                      <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover' }}>
                        <Stack alignItems="center" spacing={1}>
                          <CameraAlt sx={{ fontSize: 48, color: 'text.secondary', opacity: 0.4 }} />
                          <Typography variant="caption" color="text.secondary">Click "Start Camera" to scan QR code</Typography>
                        </Stack>
                      </Box>
                    )}
                  </Box>
                  {!scanning ? (
                    <Button variant="contained" fullWidth startIcon={<CameraAlt />} onClick={startScanner} sx={{ borderRadius: 2, textTransform: 'none' }}>Start Camera</Button>
                  ) : (
                    <Button variant="outlined" color="error" fullWidth startIcon={<Stop />} onClick={stopScanner} sx={{ borderRadius: 2, textTransform: 'none' }}>Stop Camera</Button>
                  )}
                </>
              ) : (
                <form onSubmit={handleManualSearch}>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Enter or paste the Booking ID (from confirmation screen or email)</Typography>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1}>
                      <TextField
                        fullWidth
                        size="small"
                        value={manualId}
                        onChange={(e) => setManualId(e.target.value)}
                        placeholder="e.g., BK-20260624-001"
                        InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: 'text.secondary' }} /></InputAdornment> }}
                      />
                      <Button
                        variant="outlined"
                        onClick={async () => {
                          try {
                            const text = await navigator.clipboard.readText();
                            if (text) { setManualId(text.trim()); toast.success('Pasted from clipboard'); }
                          } catch { toast.error('Could not read clipboard'); }
                        }}
                        sx={{ minWidth: 44, px: 1, borderRadius: 2 }}
                      >
                        <ContentPaste sx={{ fontSize: 18 }} />
                      </Button>
                    </Stack>
                    <Button type="submit" variant="contained" fullWidth sx={{ borderRadius: 2, textTransform: 'none' }}>Search Booking</Button>
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                    💡 Tip: Copy the Booking ID from the confirmation screen and paste it here
                  </Typography>
                </form>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Booking Found — Show Details + Action Buttons */}
      {booking && !result && (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Booking Found</Typography>
              <Stack spacing={1} sx={{ mb: 2.5 }}>
                <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Booking ID</Typography><Typography variant="caption" fontWeight={600} sx={{ fontFamily: 'monospace' }}>{booking.bookingId}</Typography></Stack>
                <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Name</Typography><Typography variant="caption" fontWeight={600}>{booking.userName}</Typography></Stack>
                <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Vehicle</Typography><Typography variant="caption" fontWeight={600}>{booking.vehicle}</Typography></Stack>
                <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Zone / Slot</Typography><Typography variant="caption" fontWeight={600}>{booking.zone}, {booking.slot}</Typography></Stack>
                <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Time</Typography><Typography variant="caption" fontWeight={600}>{booking.startTime} – {booking.endTime}</Typography></Stack>
              </Stack>

              <Stack direction="row" spacing={2}>
                {actionMode === 'entry' ? (
                  <Button variant="contained" color="success" fullWidth onClick={handleMarkEntry} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>✅ Mark Entry</Button>
                ) : (
                  <Button variant="contained" color="error" fullWidth onClick={handleMarkExit} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>🚗 Mark Exit</Button>
                )}
                <Button variant="outlined" onClick={reset} sx={{ borderRadius: 2, textTransform: 'none' }}>Cancel</Button>
              </Stack>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Result Display */}
      {result && (
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              {result.type === 'entry_success' && (
                <>
                  <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2, borderRadius: 2 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>Entry Granted</AlertTitle>
                    Vehicle entered successfully at {result.data.entryTime}
                  </Alert>
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Name</Typography><Typography variant="caption" fontWeight={600}>{result.data.userName}</Typography></Stack>
                    <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Vehicle</Typography><Typography variant="caption" fontWeight={600}>{result.data.vehicle}</Typography></Stack>
                    <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Zone / Slot</Typography><Typography variant="caption" fontWeight={600}>{result.data.zone}, {result.data.slot}</Typography></Stack>
                    <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Valid Until</Typography><Typography variant="caption" fontWeight={600}>{result.data.endTime}</Typography></Stack>
                  </Stack>
                </>
              )}

              {result.type === 'exit_success' && (
                <>
                  <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2, borderRadius: 2 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>Exit Processed</AlertTitle>
                    Vehicle exited at {result.data.exitTime}
                  </Alert>
                  {result.data.overstay && (
                    <Alert severity="warning" icon={<Warning />} sx={{ mb: 2, borderRadius: 2 }}>
                      <AlertTitle sx={{ fontWeight: 700 }}>Overstay Detected</AlertTitle>
                      Penalty of ₹{result.data.penalty} applied
                    </Alert>
                  )}
                  <Stack spacing={1}>
                    <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Duration Parked</Typography><Typography variant="caption" fontWeight={600}>{result.data.duration}</Typography></Stack>
                    <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Amount Charged</Typography><Typography variant="caption" fontWeight={700}>₹{result.data.amount}</Typography></Stack>
                    {result.data.overstay && <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Overstay Penalty</Typography><Typography variant="caption" fontWeight={700} color="error.main">₹{result.data.penalty}</Typography></Stack>}
                  </Stack>
                </>
              )}

              <Button variant="outlined" fullWidth startIcon={<Replay />} onClick={reset} sx={{ mt: 2, borderRadius: 2, textTransform: 'none' }}>Scan Next</Button>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Scan History */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={700}>Scan History</Typography>
              <Typography variant="caption" color="text.secondary">{recentScans.length} records</Typography>
            </Stack>
            <TableContainer sx={{ maxHeight: 400 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.65rem', color: 'text.secondary' } }}>
                    <TableCell>Date</TableCell>
                    <TableCell>Time</TableCell>
                    <TableCell>Booking ID</TableCell>
                    <TableCell>User</TableCell>
                    <TableCell>Zone</TableCell>
                    <TableCell>Action</TableCell>
                    <TableCell>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recentScans.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                        <Typography variant="caption" color="text.secondary">No scan history yet. Process an entry or exit to begin.</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    recentScans.map(scan => (
                      <TableRow key={scan.id} hover>
                        <TableCell><Typography variant="caption">{scan.date || '-'}</Typography></TableCell>
                        <TableCell><Typography variant="caption">{scan.time}</Typography></TableCell>
                        <TableCell><Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{scan.bookingId}</Typography></TableCell>
                        <TableCell><Typography variant="caption">{scan.user}</Typography></TableCell>
                        <TableCell><Typography variant="caption">{scan.zone || '-'}</Typography></TableCell>
                        <TableCell><Chip label={scan.action} size="small" color={scan.action === 'Entry' ? 'primary' : 'secondary'} sx={{ fontWeight: 600, fontSize: '0.55rem', height: 18 }} /></TableCell>
                        <TableCell><Chip label={scan.status} size="small" color={scan.status === 'Success' ? 'success' : 'warning'} variant="outlined" sx={{ fontWeight: 600, fontSize: '0.55rem', height: 18 }} /></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      </motion.div>
    </Box>
  );
}

export default QRScanner;
