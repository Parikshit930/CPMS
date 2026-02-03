import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';

export default function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="font-heading text-xl font-bold text-primary">
            KRMU Problem Mgmt
          </Link>
          <Link to="/">
            <Button variant="outline" size="sm">Back to Home</Button>
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="font-heading text-3xl font-bold">Terms of Use</h1>
          <p className="mt-4 text-slate-600 dark:text-slate-400">
            By using this system you agree to use it only for legitimate campus-related
            complaints and to provide accurate information. Misuse may result in account
            suspension as per institutional policy.
          </p>
        </motion.div>
      </main>
    </div>
  );
}
