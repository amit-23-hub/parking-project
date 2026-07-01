import { useState, useEffect } from 'react';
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
  TextField,
  Stack,
  MenuItem,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  Divider,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import {
  HelpOutline,
  Send,
  ExpandMore,
  Phone,
  Email,
  CheckCircle,
  DirectionsCar,
  Payment,
  QrCode2,
  Security,
  Timer,
} from '@mui/icons-material';

// FAQ data
const faqs = [
  { q: 'How do I book a parking slot?', a: 'Go to Dashboard → click on a zone → select a slot → choose date and time → confirm booking. Your QR pass will be generated immediately.' },
  { q: 'What if I arrive late?', a: 'Within 30 min of start time: no extra charge. Between 30 min and 50% of your booking time: you can still enter, full cost applies. After 50%: booking auto-cancelled, you pay per-minute for time held, rest refunded.' },
  { q: 'Can I arrive early?', a: 'Up to 15 minutes early: free entry (grace period). More than 15 min early: you can enter but will be charged per-minute for the extra early time at the zone\'s hourly rate.' },
  { q: 'How do I cancel a booking?', a: 'Go to My Bookings → find your active booking → click Cancel. Refund depends on how early you cancel: 85% if >2hrs before, 60% if 1-2hrs, 30% if 30min-1hr, and no refund if less than 30 min.' },
  { q: 'How does the wallet work?', a: 'Your wallet receives refunds from cancellations. When you book, the cost is auto-deducted from your wallet balance first.' },
  { q: 'What happens if I overstay?', a: 'You will be charged a penalty per minute for every minute beyond your booked end time. The per-minute rate is set by admin. You will receive a reminder email 15 minutes before your booking ends with the option to exit or extend.' },
  { q: 'How do I use the QR code?', a: 'After booking, go to your QR Pass page. Show the QR code at the entry gate scanner. The same QR is used for exit.' },
  { q: 'Can I extend my booking?', a: 'Yes, if the slot is available after your end time. Go to your QR Pass page and click "Extend" before your booking ends.' },
  { q: 'How does the wallet balance grow?', a: 'Wallet balance increases from: cancellation refunds (based on timing) and early exit refunds (unused time returned minus 10% fee).' },
];

const issueTypes = [
  { value: 'vehicle_issue', label: 'Vehicle Issue (damage, locked, etc.)', icon: <DirectionsCar sx={{ fontSize: 16 }} /> },
  { value: 'payment', label: 'Payment / Billing Issue', icon: <Payment sx={{ fontSize: 16 }} /> },
  { value: 'qr_issue', label: 'QR Code Not Working', icon: <QrCode2 sx={{ fontSize: 16 }} /> },
  { value: 'security', label: 'Security Concern', icon: <Security sx={{ fontSize: 16 }} /> },
  { value: 'overstay', label: 'Overstay / Penalty Dispute', icon: <Timer sx={{ fontSize: 16 }} /> },
  { value: 'other', label: 'Other', icon: <HelpOutline sx={{ fontSize: 16 }} /> },
];

function RequestHelp() {
  const { user } = useAuth();
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('medium');
  const [submitted, setSubmitted] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [myRequests, setMyRequests] = useState([]);

  // Load admin contact info and user's past requests
  useEffect(() => {
    const loadData = async () => {
      try {
        const [contactRes, requestsRes] = await Promise.all([
          api.get('/users', { params: { user_id: 'all' } }).catch(() => ({ data: {} })),
          api.get('/security', { params: { user_id: user?.email || user?.username || '' } }).catch(() => ({ data: { alerts: [] } })),
        ]);
        const users = contactRes.data.users || [];
        const admin = users.find(u => u.role === 'admin');
        if (admin) {
          setContactEmail(admin.email || '');
          setContactPhone(admin.phone || '');
        }
        // Filter to show only this user's requests
        const userEmail = user?.email || user?.username || '';
        const allAlerts = requestsRes.data.alerts || [];
        const myItems = allAlerts
          .filter(a => a.reportedBy === userEmail || a.targetUser === userEmail)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setMyRequests(myItems);
      } catch (e) { /* non-critical */ }
    };
    loadData();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!issueType || !description.trim()) {
      toast.error('Please select an issue type and describe your problem');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/help', {
        user_id: user?.email || user?.username,
        issue_type: issueType,
        description: description.trim(),
        urgency,
      });
      const id = res.data.request_id || `HLP-${Date.now().toString().slice(-6)}`;
      setTicketId(id);
      setSubmitted(true);
      toast.success('Help request submitted!');
    } catch (e) {
      console.error(e);
      toast.error('Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setIssueType('');
    setDescription('');
    setUrgency('medium');
    setTicketId('');
  };

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Help & Support</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Get help with your parking experience</Typography>
      </motion.div>

      {/* Emergency Contact */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card sx={{ mb: 3, borderLeft: '3px solid', borderColor: 'error.main' }}>
          <CardContent sx={{ py: 2, px: 2.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1}>
              <Box>
                <Typography variant="body2" fontWeight={700}>Emergency? Call security directly</Typography>
                <Typography variant="caption" color="text.secondary">For immediate assistance with vehicle safety</Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" startIcon={<Phone />} href={`tel:${contactPhone || '+918012345678'}`} sx={{ borderRadius: 2, textTransform: 'none' }}>{contactPhone || 'Call Admin'}</Button>
                <Button size="small" variant="outlined" startIcon={<Email />} href={`mailto:${contactEmail || ''}`} sx={{ borderRadius: 2, textTransform: 'none' }}>Email</Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </motion.div>

      {/* Submit Help Request OR Success */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        {submitted ? (
          <Card sx={{ mb: 3, textAlign: 'center' }}>
            <CardContent sx={{ py: 4 }}>
              <CheckCircle sx={{ fontSize: 56, color: 'success.main', mb: 2 }} />
              <Typography variant="h6" fontWeight={700} sx={{ mb: 0.5 }}>Request Submitted!</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Our team will get back to you shortly.</Typography>
              <Chip label={`Ticket: ${ticketId}`} sx={{ fontFamily: 'monospace', fontWeight: 600, mb: 2 }} />
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 3 }}>
                You'll receive a confirmation email with updates on your request.
              </Typography>
              <Button variant="outlined" onClick={handleReset} sx={{ borderRadius: 2, textTransform: 'none' }}>Submit Another Request</Button>
            </CardContent>
          </Card>
        ) : (
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Submit a Help Request</Typography>
              <form onSubmit={handleSubmit}>
                <Stack spacing={2.5}>
                  <TextField
                    label="Issue Type"
                    select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value)}
                    fullWidth
                    size="small"
                    required
                  >
                    {issueTypes.map(t => (
                      <MenuItem key={t.value} value={t.value}>
                        <Stack direction="row" spacing={1} alignItems="center">{t.icon}<span>{t.label}</span></Stack>
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    label="Urgency"
                    select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    fullWidth
                    size="small"
                  >
                    <MenuItem value="low">Low — Not urgent</MenuItem>
                    <MenuItem value="medium">Medium — Need help soon</MenuItem>
                    <MenuItem value="high">High — Urgent, need immediate help</MenuItem>
                  </TextField>

                  <TextField
                    label="Describe your issue"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    fullWidth
                    multiline
                    rows={4}
                    placeholder="Please describe what happened, where you are, and what help you need..."
                    required
                  />

                  <Button type="submit" variant="contained" startIcon={<Send />} sx={{ borderRadius: 2, textTransform: 'none', alignSelf: 'flex-start', px: 4 }}>
                    Submit Request
                  </Button>
                </Stack>
              </form>
            </CardContent>
          </Card>
        )}
      </motion.div>

      {/* My Requests - Status Tracking */}
      {myRequests.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card sx={{ mb: 3 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>My Requests & Notifications</Typography>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                      <TableCell>ID</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Admin Note</TableCell>
                      <TableCell>Date</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {myRequests.map((req) => (
                      <TableRow key={req.alertId}>
                        <TableCell><Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{req.alertId}</Typography></TableCell>
                        <TableCell><Typography variant="caption">{req.type}</Typography></TableCell>
                        <TableCell><Typography variant="caption" color="text.secondary" sx={{ maxWidth: 200, display: 'block' }} noWrap>{req.description}</Typography></TableCell>
                        <TableCell>
                          <Chip
                            label={req.status}
                            size="small"
                            color={req.status === 'Resolved' ? 'success' : req.status === 'Investigating' ? 'warning' : 'error'}
                            sx={{ fontWeight: 600, fontSize: '0.6rem', height: 20 }}
                          />
                        </TableCell>
                        <TableCell><Typography variant="caption" color="text.secondary">{req.adminNote || '-'}</Typography></TableCell>
                        <TableCell><Typography variant="caption" color="text.secondary">{req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '-'}</Typography></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* FAQ Section */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 2 }}>Frequently Asked Questions</Typography>
        {faqs.map((faq, i) => (
          <Accordion key={i} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '12px !important', mb: 1, '&:before': { display: 'none' }, overflow: 'hidden' }}>
            <AccordionSummary expandIcon={<ExpandMore />} sx={{ px: 2.5 }}>
              <Typography variant="body2" fontWeight={600}>{faq.q}</Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ px: 2.5, pt: 0 }}>
              <Typography variant="body2" color="text.secondary">{faq.a}</Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </motion.div>

      {/* Contact Info */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <Card sx={{ mt: 3 }}>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Contact Us</Typography>
            <Stack spacing={1}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Email sx={{ fontSize: 16, color: 'text.secondary' }} />
                <Typography variant="body2">{contactEmail || 'Admin email not set'}</Typography>
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Phone sx={{ fontSize: 16, color: 'text.secondary' }} />
                <Typography variant="body2">{contactPhone || 'Admin phone not set'}</Typography>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </motion.div>
    </Box>
  );
}

export default RequestHelp;
