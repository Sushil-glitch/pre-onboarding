import { motion } from 'motion/react';

export function Loader({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <motion.div
        className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-indigo-600"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
      />
      <p className="text-sm text-slate-500 font-medium">{label}</p>
    </div>
  );
}
