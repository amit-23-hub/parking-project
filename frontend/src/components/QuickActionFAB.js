import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Box,
  Fab,
  Typography,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Chip,
  CircularProgress,
} from '@mui/material';
import {
  Add,
  Close,
  LocalParking,
  HelpOutline,
  MoreTime,
} from '@mui/icons-material';
import api from '../services/api';

function QuickActionFAB() {
  const [open, setOpen] = useState(false);
  const [showZoneDialog, setShowZoneDialog] = useState(false);
  const [zones, setZones] = useState([]);
  const [loadingZones, setLoadingZones] = useState(false);
  const navigate = useNavigate();

  const actions = [
    { icon: <LocalParking />, label: 'Quick Book', action: 'selectZone', color: '#1a237e' },
    { icon: <HelpOutline />, label: 'Need Help', path: '/help', color: '#ff9800' },
    { icon: <MoreTime />, label: 'Extend Booking', path: '/qr-pass/latest', color: '#7b1fa2' },
  ];

  const handleAction = (action) => {
    setOpen(false);
    if (action.action === 'selectZone') {
      loadZones();
      setShowZoneDialog(true);
    } else if (action.path) {
      navigate(action.path);
    }
  };

  const loadZones = async () => {
    setLoadingZones(true);
    try {
      const res = await api.get('/zones');
      setZones((res.data.zones || []).map(z => ({
        zoneId: z.zoneId,
        name: z.zoneName || z.zone_name || `Zone ${z.zoneId}`,
        available: z.availableSlots || z.available_slots || 0,
        total: z.totalSlots || z.total_slots || 0,
        floor: z.floor || '',
      })).sort((a, b) => a.name.localeCompare(b.name)));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingZones(false);
    }
  };

  const handleZoneSelect = (zoneId) => {
    setShowZoneDialog(false);
    navigate(`/booking/${zoneId}`);
  };

  return (
    <>
      <Box sx={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1400 }}>
        {/* Action items */}
        <AnimatePresence>
          {open && (
            <Stack spacing={1.5} sx={{ mb: 2, alignItems: 'flex-end' }}>
              {actions.map((action, i) => (
                <motion.div
                  key={action.label}
                  initial={{ opacity: 0, y: 20, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.8 }}
                  transition={{ duration: 0.2, delay: i * 0.05 }}
                >
                  <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    onClick={() => handleAction(action)}
                    sx={{
                      cursor: 'pointer',
                      '&:hover .fab-mini': { transform: 'scale(1.1)' },
                    }}
                  >
                    <Typography
                      variant="caption"
                      fontWeight={600}
                      sx={{
                        px: 1.5,
                        py: 0.5,
                        borderRadius: 1,
                        bgcolor: 'background.paper',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {action.label}
                    </Typography>
                    <Fab
                      size="small"
                      className="fab-mini"
                      sx={{
                        bgcolor: action.color,
                        color: '#fff',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                        transition: 'transform 0.15s',
                        '&:hover': { bgcolor: action.color },
                      }}
                    >
                      {action.icon}
                    </Fab>
                  </Stack>
                </motion.div>
              ))}
            </Stack>
          )}
        </AnimatePresence>

        {/* Main FAB */}
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Fab
            color="primary"
            onClick={() => setOpen(!open)}
            sx={{
              width: 56,
              height: 56,
              boxShadow: '0 6px 20px rgba(26,35,126,0.4)',
            }}
          >
            <motion.div animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.2 }}>
              {open ? <Close /> : <Add />}
            </motion.div>
          </Fab>
        </motion.div>
      </Box>

      {/* Zone Selection Dialog */}
      <Dialog
        open={showZoneDialog}
        onClose={() => setShowZoneDialog(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Select a Zone</DialogTitle>
        <DialogContent sx={{ p: 0 }}>
          {loadingZones ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={32} />
            </Box>
          ) : zones.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4, px: 2 }}>
              <Typography variant="body2" color="text.secondary">No zones available</Typography>
            </Box>
          ) : (
            <List sx={{ pt: 0 }}>
              {zones.filter(zone => zone.available > 0).length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, px: 2 }}>
                  <Typography variant="body2" color="text.secondary">All zones are full right now. Try again later.</Typography>
                </Box>
              ) : (
                zones.filter(zone => zone.available > 0).map((zone) => (
                  <ListItemButton
                    key={zone.zoneId}
                    onClick={() => handleZoneSelect(zone.zoneId)}
                    sx={{ px: 3, py: 1.5 }}
                  >
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <LocalParking sx={{ color: 'primary.main' }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={zone.name}
                      secondary={zone.floor}
                      primaryTypographyProps={{ fontWeight: 600, fontSize: '0.9rem' }}
                      secondaryTypographyProps={{ fontSize: '0.75rem' }}
                    />
                    <Chip
                      label={`${zone.available} free`}
                      size="small"
                      color="success"
                      sx={{ fontWeight: 600, fontSize: '0.65rem' }}
                    />
                  </ListItemButton>
                ))
              )}
            </List>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default QuickActionFAB;
