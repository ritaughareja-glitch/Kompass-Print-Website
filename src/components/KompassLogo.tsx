import { motion } from 'motion/react';

interface KompassLogoProps {
  variant?: 'compact' | 'full';
  animated?: boolean;
  className?: string;
}

export function KompassLogo({
  variant = 'compact',
  animated = true,
  className = '',
}: KompassLogoProps) {
  const src = '/assets/aistudio/Kompass_Logo_f0cc6ccd.png';

  if (variant === 'compact') {
    return (
      <motion.span
        className={`relative inline-flex items-center shrink-0 overflow-hidden rounded-md py-0.5 ${className}`}
        initial={animated ? { opacity: 0, scale: 0.94 } : false}
        animate={animated ? { opacity: 1, scale: 1 } : false}
        whileHover={animated ? { scale: 1.04 } : undefined}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      >
        <img
          src={src}
          alt="Kompass Print"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-10 sm:h-11 w-auto object-contain select-none"
        />
      </motion.span>
    );
  }

  return (
    <motion.div
      className={`relative inline-flex items-center justify-center p-3 rounded-2xl bg-white border border-[#E5E3DC] shadow-xs overflow-hidden ${className}`}
      initial={animated ? { opacity: 0, y: 10, scale: 0.96 } : false}
      whileInView={animated ? { opacity: 1, y: 0, scale: 1 } : undefined}
      viewport={{ once: true, amount: 0.2 }}
      whileHover={animated ? { y: -3, scale: 1.03 } : undefined}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      {animated && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/55 to-transparent -skew-x-12"
          initial={{ x: '-140%' }}
          animate={{ x: '220%' }}
          transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 4.5, ease: 'easeInOut' }}
        />
      )}
      <img
        src={src}
        alt="Kompass Print Official Logo"
        decoding="async"
        referrerPolicy="no-referrer"
        className="h-20 sm:h-24 w-auto object-contain select-none relative z-10"
      />
    </motion.div>
  );
}
