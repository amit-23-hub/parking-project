import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Stack,
  Chip,
  Divider,
} from '@mui/material';
import {
  AccountBalanceWallet,
  ArrowForward,
} from '@mui/icons-material';
import { getBalance, getTransactions, subscribeToWallet } from '../utils/wallet';

/**
 * Wallet card for the User Dashboard.
 * Shows balance and last 3 transactions.
 */
function WalletCard() {
  const navigate = useNavigate();
  const [balance, setBalance] = useState(getBalance());
  const [transactions, setTransactions] = useState(getTransactions(3));

  useEffect(() => {
    const unsubscribe = subscribeToWallet((snapshot) => {
      setBalance(snapshot.balance);
      setTransactions(snapshot.transactions.slice(0, 3));
    });
    return unsubscribe;
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
    >
      <Card sx={{ height: '100%' }}>
        <CardContent sx={{ p: 3 }}>
          {/* Header */}
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <AccountBalanceWallet sx={{ color: 'primary.main' }} />
              <Typography variant="h6" fontWeight={700}>Wallet</Typography>
            </Stack>
            <Button
              size="small"
              endIcon={<ArrowForward sx={{ fontSize: 14 }} />}
              onClick={() => navigate('/wallet')}
              sx={{ textTransform: 'none', fontSize: '0.75rem' }}
            >
              View All
            </Button>
          </Stack>

          {/* Balance */}
          <Box sx={{ textAlign: 'center', py: 2, px: 2, borderRadius: 2, bgcolor: 'action.hover', mb: 2 }}>
            <Typography variant="h4" fontWeight={700} color="primary.main">
              ₹{balance.toLocaleString()}
            </Typography>
            <Typography variant="caption" color="text.secondary">Available Balance</Typography>
          </Box>

          <Divider sx={{ mb: 2 }} />

          {/* Recent transactions */}
          <Typography variant="caption" fontWeight={600} color="text.secondary" sx={{ mb: 1, display: 'block' }}>
            Recent Activity
          </Typography>
          <Stack spacing={1}>
            {transactions.length > 0 ? transactions.map((tx) => (
              <Box key={tx.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ flex: 1, mr: 1 }}>
                  {tx.description || tx.reason}
                </Typography>
                <Chip
                  label={`${tx.type === 'credit' ? '+' : '-'}₹${tx.amount}`}
                  size="small"
                  sx={{
                    fontWeight: 700,
                    fontSize: '0.65rem',
                    height: 22,
                    bgcolor: tx.type === 'credit' ? 'rgba(76,175,80,0.1)' : 'rgba(244,67,54,0.1)',
                    color: tx.type === 'credit' ? '#4caf50' : '#f44336',
                  }}
                />
              </Box>
            )) : (
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 1 }}>
                No transactions yet
              </Typography>
            )}
          </Stack>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default WalletCard;
