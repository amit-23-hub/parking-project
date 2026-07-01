import { motion } from 'framer-motion';

/**
 * Wraps page content with a fade-in + slide-up animation.
 * Use around all page-level components for consistent transitions.
 */
function PageTransition({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export default PageTransition;
