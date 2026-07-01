import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Box,
  Typography,
  CircularProgress,
  Button,
  Card,
  CardContent,
  Stack,
  Chip,
  Switch,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import {
  AccountBalanceWallet,
  Replay,
  Stars,
  EmojiEvents,
  Info,
} from '@mui/icons-material';

import api from '../services/api';
import { useAuth } from '../App';

function Wallet() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [autoPay, setAutoPay] = useState(true);
  const [page, setPage] = useState(0);
  const rowsPerPage = 7;

  useEffect(() => { loadWallet(); }, []);

  const loadWallet = async () => {
    try {
      const res = await api.get('/users', { params: { user_id: user?.email || user?.username } });
      const userData = res.data.user || res.data;
      setBalance(userData?.walletBalance || userData?.wallet || 0);
      setTransactions(userData?.transactions || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const filtered = transactions.filter(t => {
    if (filter === 'credits') return t.type === 'credit';
    if (filter === 'debits') return t.type === 'debit';
    return true;
  });

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 3, md: 4 } }}>
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Wallet</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Your wallet balance and transaction history</Typography>
      </motion.div>

      {/* 1. Balance */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card sx={{ mb: 3, textAlign: 'center' }}>
          <CardContent sx={{ py: 4 }}>
            <AccountBalanceWallet sx={{ fontSize: 40, color: 'primary.main', mb: 1 }} />
            <Typography variant="h3" fontWeight={700} color="primary.main">₹{balance}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Available Balance</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
              Wallet is used for booking payments, refunds, and penalties
            </Typography>
            <Button
              variant="contained"
              size="small"
              onClick={async () => {
                try {
                  await api.put('/users', { user_id: user?.email || user?.username, add_funds: 500 });
                  loadWallet();
                  toast.success('₹500 added to wallet');
                } catch (e) { toast.error('Failed to add funds'); }
              }}
              sx={{ mt: 2, borderRadius: 2, textTransform: 'none' }}
            >
              + Add ₹500
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* 2. How Wallet Works */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Card sx={{ mb: 3 }}>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
              <Info sx={{ fontSize: 18, color: 'primary.main' }} />
              <Typography variant="subtitle2" fontWeight={700}>How Wallet Works</Typography>
            </Stack>
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Replay sx={{ fontSize: 18, color: '#00c9a7' }} />
                <Typography variant="body2">Cancel a booking → partial refund added to wallet (based on cancellation timing)</Typography>
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Stars sx={{ fontSize: 18, color: '#ffc107' }} />
                <Typography variant="body2">Early exit → unused time refund goes to wallet</Typography>
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <EmojiEvents sx={{ fontSize: 18, color: '#f44336' }} />
                <Typography variant="body2">Penalties (no-show, overstay) are deducted from wallet</Typography>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </motion.div>

      {/* 4. Auto-pay Toggle */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card sx={{ mb: 3 }}>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Box>
                <Typography variant="subtitle2" fontWeight={700}>Auto-pay from Wallet</Typography>
                <Typography variant="caption" color="text.secondary">
                  {autoPay ? 'Booking cost is deducted from wallet first' : 'Wallet will not be used for payments'}
                </Typography>
              </Box>
              <Switch checked={autoPay} onChange={(e) => setAutoPay(e.target.checked)} />
            </Stack>
            {autoPay && balance < 125 && (
              <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 2, bgcolor: 'rgba(255,193,7,0.08)', border: '1px solid', borderColor: 'warning.main' }}>
                <Typography variant="caption" color="warning.main">
                  Low balance. If booking costs more than ₹{balance}, the remaining will be charged separately.
                </Typography>
              </Box>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* 3. Transaction History */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={700}>Transaction History</Typography>
              <ToggleButtonGroup value={filter} exclusive onChange={(_, v) => { if (v) { setFilter(v); setPage(0); } }} size="small">
                <ToggleButton value="all" sx={{ px: 1.5, textTransform: 'none', fontSize: '0.7rem' }}>All</ToggleButton>
                <ToggleButton value="credits" sx={{ px: 1.5, textTransform: 'none', fontSize: '0.7rem' }}>Refunds</ToggleButton>
                <ToggleButton value="debits" sx={{ px: 1.5, textTransform: 'none', fontSize: '0.7rem' }}>Debits</ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ '& th': { fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary' } }}>
                    <TableCell>Date</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Amount</TableCell>
                    <TableCell align="right">Balance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((tx, i) => (
                    <TableRow key={tx.id} sx={{ bgcolor: i % 2 === 0 ? 'transparent' : 'action.hover' }}>
                      <TableCell><Typography variant="caption">{tx.date}</Typography></TableCell>
                      <TableCell><Typography variant="caption">{tx.description}</Typography></TableCell>
                      <TableCell align="right">
                        <Typography variant="caption" fontWeight={700} color={tx.type === 'credit' ? 'success.main' : 'error.main'}>
                          {tx.type === 'credit' ? '+' : '-'}₹{tx.amount}
                        </Typography>
                      </TableCell>
                      <TableCell align="right"><Typography variant="caption">₹{tx.balance}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination component="div" count={filtered.length} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} rowsPerPageOptions={[7]} />
          </CardContent>
        </Card>
      </motion.div>
    </Box>
  );
}

export default Wallet;
