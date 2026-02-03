import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';

export default function Contact() {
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
          <h1 className="font-heading text-3xl font-bold">Contact</h1>
          <p className="mt-4 text-slate-600 dark:text-slate-400">
            For support or queries regarding the Problem Management System, please reach out to your
            department admin or the college IT support.
          </p>
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
            <p className="font-medium text-slate-900 dark:text-white">KRMU Campus Support</p>
            <p className="text-slate-600 dark:text-slate-400">support@krmu.edu (example)</p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
