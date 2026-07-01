import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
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
  ToggleButtonGroup,
  ToggleButton,
  Stepper,
  Step,
  StepLabel,
  StepContent,
  CircularProgress,
} from '@mui/material';
import {
  Map,
  DirectionsCar,
  Navigation,
  Share,
  Layers,
  Timer,
  TurnRight,
  ArrowUpward,
  TurnLeft,
  LocalParking,
  MyLocation,
} from '@mui/icons-material';

// Parking facility info
const facility = {
  name: 'PARK SYNC Tower Complex',
  address: '123 Business Park, Whitefield, Bangalore 560066',
  lat: 12.9698,
  lng: 77.7500,
  phone: '+91 80 1234 5678',
};

// Indoor map floor definitions
const floorMaps = {
  'G': { label: 'Ground', slots: 20 },
  '1': { label: 'Floor 1', slots: 30 },
  '2': { label: 'Floor 2', slots: 25 },
  '3': { label: 'Floor 3', slots: 15 },
  'B': { label: 'Basement', slots: 20 },
};

function NavigateToSlot() {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const [view, setView] = useState('indoor');
  const [selectedFloor, setSelectedFloor] = useState('G');
  const [slotData, setSlotData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadBooking(); }, [bookingId]);

  const loadBooking = async () => {
    try {
      const userEmail = user?.email || user?.username;
      const res = await api.get('/bookings', { params: { user_id: userEmail } });
      const bookings = res.data.bookings || [];

      let found = null;
      if (bookingId === 'current') {
        found = bookings.find(b => b.status === 'confirmed' || b.status === 'checked-in');
      } else {
        found = bookings.find(b => b.bookingId === bookingId);
      }

      if (found) {
        // Try to get zone name from zones API
        let zoneName = found.zoneName || found.zone_name || found.zoneId || 'Zone';
        try {
          const zonesRes = await api.get('/zones');
          const zones = zonesRes.data.zones || [];
          const zone = zones.find(z => z.zoneId === found.zoneId);
          if (zone) {
            zoneName = zone.zone_name || zone.zoneName || zone.name || zoneName;
            const floorKey = (zone.floor || 'Ground').charAt(0) === 'B' ? 'B' : (zone.floor || 'Ground').match(/\d/) ? zone.floor.match(/\d/)[0] : 'G';
            setSelectedFloor(floorKey);
          }
        } catch (e) { /* ignore */ }

        setSlotData({
          zone: zoneName,
          floor: found.floor || 'Ground',
          slot: `#${found.slotNumber || found.slot || 1}`,
          slotNumber: found.slotNumber || found.slot || 1,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${facility.lat},${facility.lng}`;
  const shareUrl = `https://www.google.com/maps/place/${facility.lat},${facility.lng}`;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'PARK SYNC Location', text: `Parking at ${facility.name}`, url: shareUrl });
      } catch { /* user cancelled */ }
    } else {
      navigator.clipboard.writeText(shareUrl);
      toast.success('Location link copied!');
    }
  };

  // Generate nav steps based on real slot data
  const navSteps = slotData ? [
    { label: 'Enter from Main Gate', description: 'Drive through the main entrance barrier. Keep your QR ready for scanning.', icon: <DirectionsCar /> },
    { label: 'Turn right after barrier', description: 'After the entry barrier, take an immediate right turn.', icon: <TurnRight /> },
    { label: `Go to ${slotData.floor}`, description: `Follow the signs to ${slotData.floor}. Take the ramp if going up.`, icon: <ArrowUpward /> },
    { label: `Find ${slotData.zone}`, description: `Look for zone signs. ${slotData.zone} is clearly marked.`, icon: <TurnLeft /> },
    { label: `Park at Slot ${slotData.slot}`, description: `Your slot ${slotData.slot} is marked. Park within the lines.`, icon: <LocalParking /> },
  ] : [];

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  if (!slotData) return (
    <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>No Active Booking</Typography>
      <Typography variant="body2" color="text.secondary">Book a parking slot to get navigation directions.</Typography>
    </Box>
  );

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Navigate to Your Slot</Typography>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
          <Chip label={slotData.zone} size="small" variant="outlined" />
          <Chip label={slotData.floor} size="small" variant="outlined" />
          <Chip label={`Slot ${slotData.slot}`} size="small" color="primary" />
          <Chip icon={<Timer sx={{ fontSize: 14 }} />} label="~3 min walk" size="small" variant="outlined" />
        </Stack>
      </motion.div>

      {/* View Toggle */}
      <ToggleButtonGroup value={view} exclusive onChange={(_, v) => v && setView(v)} fullWidth size="small" sx={{ mb: 3 }}>
        <ToggleButton value="outdoor" sx={{ py: 1.2, textTransform: 'none', fontWeight: 600, gap: 1 }}>
          <Map fontSize="small" /> Getting to Parking
        </ToggleButton>
        <ToggleButton value="indoor" sx={{ py: 1.2, textTransform: 'none', fontWeight: 600, gap: 1 }}>
          <MyLocation fontSize="small" /> Finding Your Slot
        </ToggleButton>
      </ToggleButtonGroup>

      {/* OUTDOOR: Getting to the Parking */}
      {view === 'outdoor' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Stack spacing={3}>
            {/* Google Maps Embed */}
            <Card>
              <Box sx={{ width: '100%', height: 280, borderRadius: '16px 16px 0 0', overflow: 'hidden' }}>
                <iframe
                  title="Parking Location"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  src={`https://www.google.com/maps/embed/v1/place?key=YOUR_API_KEY&q=${facility.lat},${facility.lng}&zoom=15`}
                  allowFullScreen
                />
              </Box>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" fontWeight={700}>{facility.name}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{facility.address}</Typography>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <Button
                    variant="contained"
                    startIcon={<Navigation />}
                    onClick={() => window.open(googleMapsUrl, '_blank')}
                    sx={{ borderRadius: 2, textTransform: 'none', flex: 1 }}
                  >
                    Open in Google Maps
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<Share />}
                    onClick={handleShare}
                    sx={{ borderRadius: 2, textTransform: 'none', flex: 1 }}
                  >
                    Share Location
                  </Button>
                </Stack>
              </CardContent>
            </Card>

            {/* Facility Info */}
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Facility Info</Typography>
                <Stack spacing={1}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Phone</Typography><Typography variant="caption" fontWeight={500}>{facility.phone}</Typography></Stack>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Your Floor</Typography><Typography variant="caption" fontWeight={500}>{slotData.floor}</Typography></Stack>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">Your Slot</Typography><Typography variant="caption" fontWeight={600} color="primary.main">{slotData.slot} ({slotData.zone})</Typography></Stack>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </motion.div>
      )}

      {/* INDOOR: Finding Your Slot */}
      {view === 'indoor' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Stack spacing={3}>
            {/* Floor Selector */}
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Floor Level</Typography>
                  <Chip icon={<Layers sx={{ fontSize: 14 }} />} label={`${floorMaps[selectedFloor].label} — ${floorMaps[selectedFloor].slots} slots`} size="small" variant="outlined" />
                </Stack>
                <ToggleButtonGroup value={selectedFloor} exclusive onChange={(_, v) => v && setSelectedFloor(v)} size="small" fullWidth>
                  {Object.keys(floorMaps).map(f => (
                    <ToggleButton key={f} value={f} sx={{ textTransform: 'none', fontWeight: 600 }}>
                      {f === 'G' ? 'Ground' : `Floor ${f}`}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </CardContent>
            </Card>

            {/* Indoor Parking Map */}
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>Parking Layout — {floorMaps[selectedFloor].label}</Typography>
                <Box sx={{ bgcolor: (t) => t.palette.mode === 'dark' ? '#333' : '#f5f5f5', borderRadius: 2, p: 2, position: 'relative', overflow: 'auto' }}>
                  {/* Simplified layout */}
                  {['A', 'B', 'C', 'D'].map((row, ri) => (
                    <Box key={row} sx={{ mb: ri < 3 ? 1 : 0 }}>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Typography variant="caption" sx={{ width: 16, fontWeight: 700, color: 'text.secondary' }}>{row}</Typography>
                        {Array.from({ length: 6 }, (_, si) => {
                          const slotNum = ri * 6 + si + 1;
                          const isTarget = slotNum === (slotData.slotNumber || 1);
                          const isOccupied = !isTarget && [2, 5, 8, 11, 17, 20].includes(slotNum);
                          return (
                            <Box
                              key={si}
                              sx={{
                                width: { xs: 36, sm: 48 },
                                height: { xs: 28, sm: 36 },
                                borderRadius: 1,
                                border: '2px solid',
                                borderColor: isTarget ? 'primary.main' : isOccupied ? '#f44336' : '#4caf50',
                                bgcolor: isTarget ? 'rgba(255,107,53,0.12)' : isOccupied ? 'rgba(244,67,54,0.05)' : 'rgba(76,175,80,0.05)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                position: 'relative',
                                animation: isTarget ? 'pulse 2s infinite' : 'none',
                              }}
                            >
                              <Typography variant="caption" sx={{ fontSize: '0.55rem', fontWeight: isTarget ? 700 : 500, color: isTarget ? 'primary.main' : 'text.secondary' }}>
                                {slotNum}
                              </Typography>
                              {isTarget && <Box sx={{ position: 'absolute', top: -2, right: -2, width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main' }} />}
                            </Box>
                          );
                        })}
                      </Stack>
                      {ri === 1 && (
                        <Box sx={{ height: 14, mx: 2, my: 0.5, borderRadius: 1, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Typography variant="caption" sx={{ fontSize: '0.45rem', letterSpacing: 1, color: 'text.secondary' }}>DRIVING LANE</Typography>
                        </Box>
                      )}
                    </Box>
                  ))}

                  {/* Landmarks */}
                  <Stack direction="row" spacing={2} sx={{ mt: 2, pt: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
                    <Chip label="🛗 Elevator" size="small" sx={{ fontSize: '0.6rem', height: 20 }} />
                    <Chip label="🚪 Stairs" size="small" sx={{ fontSize: '0.6rem', height: 20 }} />
                    <Chip label="🧯 Fire Exit" size="small" sx={{ fontSize: '0.6rem', height: 20 }} />
                    <Chip label="🚻 Restroom" size="small" sx={{ fontSize: '0.6rem', height: 20 }} />
                  </Stack>
                </Box>

                {/* Legend */}
                <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                  <Stack direction="row" spacing={0.5} alignItems="center"><Box sx={{ width: 12, height: 12, borderRadius: 0.5, border: '2px solid', borderColor: 'primary.main', bgcolor: 'rgba(255,107,53,0.12)' }} /><Typography variant="caption">Your Slot</Typography></Stack>
                  <Stack direction="row" spacing={0.5} alignItems="center"><Box sx={{ width: 12, height: 12, borderRadius: 0.5, border: '2px solid #4caf50' }} /><Typography variant="caption">Available</Typography></Stack>
                  <Stack direction="row" spacing={0.5} alignItems="center"><Box sx={{ width: 12, height: 12, borderRadius: 0.5, border: '2px solid #f44336' }} /><Typography variant="caption">Occupied</Typography></Stack>
                </Stack>
              </CardContent>
            </Card>

            {/* Step-by-step Directions */}
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700}>Directions</Typography>
                  <Chip icon={<Timer sx={{ fontSize: 14 }} />} label="~3 min" size="small" color="primary" variant="outlined" />
                </Stack>
                <Stepper orientation="vertical" activeStep={-1}>
                  {navSteps.map((step, i) => (
                    <Step key={i} active expanded>
                      <StepLabel
                        StepIconComponent={() => (
                          <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                            {step.icon}
                          </Box>
                        )}
                      >
                        <Typography variant="body2" fontWeight={600}>{step.label}</Typography>
                      </StepLabel>
                      <StepContent>
                        <Typography variant="caption" color="text.secondary">{step.description}</Typography>
                      </StepContent>
                    </Step>
                  ))}
                </Stepper>
              </CardContent>
            </Card>
          </Stack>
        </motion.div>
      )}

      {/* Pulse animation */}
      <style>{`@keyframes pulse { 0%,100%{box-shadow:0 0 0 0 rgba(255,107,53,0.4)} 70%{box-shadow:0 0 0 6px rgba(255,107,53,0)} }`}</style>
    </Box>
  );
}

export default NavigateToSlot;
