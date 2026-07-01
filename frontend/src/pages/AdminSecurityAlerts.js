import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  Button,
  Chip,
  Stack,
  TextField,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Alert,
  AlertTitle,
  CircularProgress,
  Tabs,
  Tab,
} from '@mui/material';
import {
  ReportProblem,
  Send,
  CheckCircle,
  Add,
  FiberManualRecord,
  HelpOutline,
} from '@mui/icons-material';

const priorityColors = { Critical: '#ff4444', High: '#ff6b35', Medium: '#ffc107', Low: '#00c9a7' };
const statusColors = { Open: 'error', Investigating: 'warning', Resolved: 'success' };

function AdminSecurityAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [helpRequests, setHelpRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [activeTab, setActiveTab] = useState(0); // 0: security, 1: help requests
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [newReport, setNewReport] = useState({ type: 'Unauthorized Vehicle', zone: '', slot: '', description: '', priority: 'Medium', targetUser: '' });
  const [zones, setZones] = useState([]);
  const rowsPerPage = 8;

  useEffect(() => { loadAlerts(); loadZones(); }, []);

  const loadAlerts = async () => {
    try {
      const res = await api.get('/security');
      const items = res.data.alerts || [];
      // Separate security alerts from help requests
      const securityItems = [];
      const helpItems = [];
      items.forEach(a => {
        const mapped = {
          id: a.alertId,
          type: a.type || 'Other',
          zone: a.zoneId || 'Unknown',
          slot: a.slot || '-',
          description: a.description || '',
          reportedAt: a.createdAt ? new Date(a.createdAt).toLocaleString('en-IN') : '-',
          status: a.status || 'Open',
          priority: a.priority || 'Medium',
          reportedBy: a.reportedBy || 'Admin',
          targetUser: a.targetUser || '',
          adminNote: a.adminNote || '',
          category: a.category || 'security',
        };
        if (a.category === 'help_request') {
          helpItems.push(mapped);
        } else {
          securityItems.push(mapped);
        }
      });
      setAlerts(securityItems);
      setHelpRequests(helpItems);
    } catch (e) {
      console.error('Failed to load security alerts:', e);
    } finally {
      setLoading(false);
    }
  };

  const loadZones = async () => {
    try {
      const res = await api.get('/zones');
      const z = (res.data.zones || []).sort((a, b) => {
        const nameA = (a.zone_name || a.zoneName || a.zoneId || '').toLowerCase();
        const nameB = (b.zone_name || b.zoneName || b.zoneId || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
      setZones(z);
    } catch (e) {
      console.error(e);
    }
  };

  const currentList = activeTab === 0 ? alerts : helpRequests;
  const filtered = currentList.filter(a => {
    const matchesStatus = filter === 'all' || a.status.toLowerCase() === filter;
    const matchesPriority = priorityFilter === 'all' || a.priority.toLowerCase() === priorityFilter;
    return matchesStatus && matchesPriority;
  });

  const openCount = alerts.filter(a => a.status === 'Open').length;
  const investigatingCount = alerts.filter(a => a.status === 'Investigating').length;
  const resolvedCount = alerts.filter(a => a.status === 'Resolved').length;
  const criticalCount = alerts.filter(a => a.priority === 'Critical' && a.status !== 'Resolved').length;
  const helpOpenCount = helpRequests.filter(a => a.status === 'Open').length;

  const handleResolve = async (id) => {
    const note = window.prompt('Add a note for the user (optional):') || '';
    try {
      await api.put('/security', { alert_id: id, status: 'Resolved', note });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'Resolved' } : a));
      setSelectedAlert(null);
      toast.success('Alert resolved. User has been notified via email.');
    } catch (e) {
      toast.error('Failed to resolve alert');
    }
  };

  const handleInvestigate = async (id) => {
    try {
      await api.put('/security', { alert_id: id, status: 'Investigating' });
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: 'Investigating' } : a));
      setSelectedAlert(null);
      toast.success('Marked as investigating');
    } catch (e) {
      toast.error('Failed to update alert');
    }
  };

  const handleSubmitReport = async () => {
    if (!newReport.description.trim()) { toast.error('Description is required'); return; }
    try {
      await api.post('/security', {
        type: newReport.type,
        zone_id: newReport.zone,
        slot: newReport.slot,
        description: newReport.description,
        priority: newReport.priority,
        reported_by: 'Admin',
        target_user: newReport.targetUser,
      });
      setShowReport(false);
      setNewReport({ type: 'Unauthorized Vehicle', zone: '', slot: '', description: '', priority: 'Medium', targetUser: '' });
      toast.success('Security alert created');
      loadAlerts();
    } catch (e) {
      toast.error('Failed to create alert');
    }
  };

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ mb: 3 }} spacing={2}>
          <Box>
            <Typography variant="h5" fontWeight={700}>Security Alerts</Typography>
            <Typography variant="body2" color="text.secondary">Monitor and manage parking security incidents</Typography>
          </Box>
          <Button variant="contained" startIcon={<Add />} onClick={() => setShowReport(true)} sx={{ borderRadius: 2, textTransform: 'none' }}>
            Report Incident
          </Button>
        </Stack>
      </motion.div>

      {/* Stats */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={6} sm={3}>
            <Card sx={{ borderLeft: '3px solid #ff4444' }}>
              <CardContent sx={{ py: 2, px: 2 }}>
                <Typography variant="h5" fontWeight={700} color="error.main">{openCount}</Typography>
                <Typography variant="caption" color="text.secondary">Open Alerts</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Card sx={{ borderLeft: '3px solid #ffc107' }}>
              <CardContent sx={{ py: 2, px: 2 }}>
                <Typography variant="h5" fontWeight={700} color="warning.main">{investigatingCount}</Typography>
                <Typography variant="caption" color="text.secondary">Investigating</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Card sx={{ borderLeft: '3px solid #00c9a7' }}>
              <CardContent sx={{ py: 2, px: 2 }}>
                <Typography variant="h5" fontWeight={700} color="success.main">{resolvedCount}</Typography>
                <Typography variant="caption" color="text.secondary">Resolved</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={6} sm={3}>
            <Card sx={{ borderLeft: '3px solid #ff4444' }}>
              <CardContent sx={{ py: 2, px: 2 }}>
                <Typography variant="h5" fontWeight={700} color="error.main">{criticalCount}</Typography>
                <Typography variant="caption" color="text.secondary">Critical Active</Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </motion.div>

      {/* Critical Alert Banner */}
      {criticalCount > 0 && (
        <Alert severity="error" icon={<ReportProblem />} sx={{ mb: 3, borderRadius: 2 }}>
          <AlertTitle sx={{ fontWeight: 700 }}>{criticalCount} Critical Alert{criticalCount > 1 ? 's' : ''} Active</AlertTitle>
          Immediate attention required for high-priority security incidents.
        </Alert>
      )}

      {/* Tabs: Security / Help Requests */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.12 }}>
        <Tabs value={activeTab} onChange={(_, v) => { setActiveTab(v); setPage(0); }} sx={{ mb: 2, '& .MuiTab-root': { fontWeight: 600, textTransform: 'none' } }}>
          <Tab icon={<ReportProblem sx={{ fontSize: 18 }} />} iconPosition="start" label={`Security Alerts (${alerts.length})`} />
          <Tab icon={<HelpOutline sx={{ fontSize: 18 }} />} iconPosition="start" label={`User Help Requests (${helpRequests.length})`} />
        </Tabs>
      </motion.div>

      {/* Filters */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>
        <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
          <TextField select size="small" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(0); }} sx={{ minWidth: 130 }}>
            <MenuItem value="all">All Status</MenuItem>
            <MenuItem value="open">Open</MenuItem>
            <MenuItem value="investigating">Investigating</MenuItem>
            <MenuItem value="resolved">Resolved</MenuItem>
          </TextField>
          <TextField select size="small" value={priorityFilter} onChange={(e) => { setPriorityFilter(e.target.value); setPage(0); }} sx={{ minWidth: 130 }}>
            <MenuItem value="all">All Priority</MenuItem>
            <MenuItem value="critical">Critical</MenuItem>
            <MenuItem value="high">High</MenuItem>
            <MenuItem value="medium">Medium</MenuItem>
            <MenuItem value="low">Low</MenuItem>
          </TextField>
        </Stack>
      </motion.div>

      {/* Alerts Table */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        {filtered.length === 0 ? (
          <Card sx={{ textAlign: 'center', py: 6 }}>
            <Typography variant="h6" color="text.secondary">No security alerts</Typography>
            <Typography variant="body2" color="text.secondary">All clear — no incidents to show.</Typography>
          </Card>
        ) : (
          <Card>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                    <TableCell>Priority</TableCell>
                    <TableCell>Type</TableCell>
                    <TableCell>{activeTab === 0 ? 'Location' : 'Reported By'}</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell>Reported</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((alert) => (
                    <TableRow key={alert.id} sx={{ cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }} onClick={() => setSelectedAlert(alert)}>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <FiberManualRecord sx={{ fontSize: 10, color: priorityColors[alert.priority] || '#b0b0b0' }} />
                          <Typography variant="caption" fontWeight={600} sx={{ color: priorityColors[alert.priority] || '#b0b0b0' }}>{alert.priority}</Typography>
                        </Stack>
                      </TableCell>
                      <TableCell><Typography variant="body2" fontWeight={500}>{alert.type}</Typography></TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {activeTab === 0 ? `${alert.zone}${alert.slot !== '-' ? `, ${alert.slot}` : ''}` : alert.reportedBy}
                        </Typography>
                      </TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 200, display: 'block' }}>{alert.description}</Typography></TableCell>
                      <TableCell><Typography variant="caption" color="text.secondary">{alert.reportedAt}</Typography></TableCell>
                      <TableCell><Chip label={alert.status} size="small" color={statusColors[alert.status] || 'default'} sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} /></TableCell>
                      <TableCell>
                        {alert.status !== 'Resolved' && (
                          <Button size="small" variant="outlined" onClick={(e) => { e.stopPropagation(); handleResolve(alert.id); }} sx={{ textTransform: 'none', fontSize: '0.65rem', borderRadius: 1.5 }}>
                            Resolve
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination component="div" count={filtered.length} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} rowsPerPageOptions={[5]} />
          </Card>
        )}
      </motion.div>

      {/* Alert Detail Dialog */}
      <Dialog open={Boolean(selectedAlert)} onClose={() => setSelectedAlert(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        {selectedAlert && (
          <>
            <DialogTitle sx={{ fontWeight: 700 }}>Alert Details</DialogTitle>
            <DialogContent>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <FiberManualRecord sx={{ fontSize: 12, color: priorityColors[selectedAlert.priority] }} />
                  <Typography variant="body1" fontWeight={700}>{selectedAlert.type}</Typography>
                  <Chip label={selectedAlert.priority} size="small" sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20, bgcolor: `${priorityColors[selectedAlert.priority]}20`, color: priorityColors[selectedAlert.priority] }} />
                  <Chip label={selectedAlert.status} size="small" color={statusColors[selectedAlert.status] || 'default'} sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }} />
                </Stack>

                <Card variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                  <Grid container spacing={2}>
                    <Grid item xs={6}><Typography variant="caption" color="text.secondary">Zone</Typography><Typography variant="body2" fontWeight={600}>{selectedAlert.zone}</Typography></Grid>
                    <Grid item xs={6}><Typography variant="caption" color="text.secondary">Slot</Typography><Typography variant="body2" fontWeight={600}>{selectedAlert.slot}</Typography></Grid>
                    <Grid item xs={6}><Typography variant="caption" color="text.secondary">Reported At</Typography><Typography variant="body2" fontWeight={500}>{selectedAlert.reportedAt}</Typography></Grid>
                    <Grid item xs={6}><Typography variant="caption" color="text.secondary">Reported By</Typography><Typography variant="body2" fontWeight={500}>{selectedAlert.reportedBy}</Typography></Grid>
                  </Grid>
                </Card>

                <Box>
                  <Typography variant="caption" color="text.secondary">Description</Typography>
                  <Typography variant="body2">{selectedAlert.description}</Typography>
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setSelectedAlert(null)} sx={{ textTransform: 'none' }}>Close</Button>
              {selectedAlert.status !== 'Resolved' && (
                <>
                  <Button variant="outlined" onClick={() => handleInvestigate(selectedAlert.id)} sx={{ textTransform: 'none', borderRadius: 2 }}>
                    Mark Investigating
                  </Button>
                  <Button variant="contained" color="success" startIcon={<CheckCircle />} onClick={() => handleResolve(selectedAlert.id)} sx={{ textTransform: 'none', borderRadius: 2 }}>
                    Resolve
                  </Button>
                </>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Report Incident Dialog */}
      <Dialog open={showReport} onClose={() => setShowReport(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Report Security Incident</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Incident Type" select value={newReport.type} onChange={(e) => setNewReport({ ...newReport, type: e.target.value })} fullWidth size="small">
              <MenuItem value="Unauthorized Vehicle">Unauthorized Vehicle</MenuItem>
              <MenuItem value="Suspicious Activity">Suspicious Activity</MenuItem>
              <MenuItem value="Vehicle Damage">Vehicle Damage</MenuItem>
              <MenuItem value="Vehicle Theft Attempt">Vehicle Theft Attempt</MenuItem>
              <MenuItem value="Fire Alarm">Fire Alarm</MenuItem>
              <MenuItem value="Light Malfunction">Light/Infrastructure Issue</MenuItem>
              <MenuItem value="Emergency">Emergency</MenuItem>
              <MenuItem value="Other">Other</MenuItem>
            </TextField>
            <Stack direction="row" spacing={2}>
              <TextField label="Zone" select value={newReport.zone} onChange={(e) => setNewReport({ ...newReport, zone: e.target.value })} fullWidth size="small">
                {zones.map(z => {
                  const name = z.zone_name || z.zoneName || z.zoneId;
                  return <MenuItem key={z.zoneId} value={z.zoneId}>{name}</MenuItem>;
                })}
              </TextField>
              <TextField label="Slot/Area" value={newReport.slot} onChange={(e) => setNewReport({ ...newReport, slot: e.target.value })} fullWidth size="small" placeholder="e.g., #15 or Ramp" />
            </Stack>
            <TextField label="Priority" select value={newReport.priority} onChange={(e) => setNewReport({ ...newReport, priority: e.target.value })} fullWidth size="small">
              <MenuItem value="Critical">🔴 Critical</MenuItem>
              <MenuItem value="High">🟠 High</MenuItem>
              <MenuItem value="Medium">🟡 Medium</MenuItem>
              <MenuItem value="Low">🟢 Low</MenuItem>
            </TextField>
            <TextField label="Description" value={newReport.description} onChange={(e) => setNewReport({ ...newReport, description: e.target.value })} fullWidth multiline rows={3} placeholder="Describe the incident in detail..." />
            <TextField label="Notify User (email, optional)" value={newReport.targetUser} onChange={(e) => setNewReport({ ...newReport, targetUser: e.target.value })} fullWidth size="small" placeholder="e.g., choudharyvedika22@gmail.com — leave empty if no specific user" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setShowReport(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button variant="contained" startIcon={<Send />} onClick={handleSubmitReport} sx={{ borderRadius: 2, textTransform: 'none' }}>Submit Report</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AdminSecurityAlerts;
