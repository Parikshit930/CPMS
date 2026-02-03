import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';

export default function About() {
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
          className="prose dark:prose-invert"
        >
          <h1 className="font-heading text-3xl font-bold">About Us</h1>
          <p className="text-slate-600 dark:text-slate-400">
            The KRMU Smart College Problem Management System is designed to streamline
            how students report issues and how the administration tracks and resolves them.
            We aim to make campus life better through transparency, accountability, and
            timely resolution.
          </p>
          <h2 className="font-heading text-xl font-semibold mt-8">Our Mission</h2>
          <p className="text-slate-600 dark:text-slate-400">
            To provide a single, easy-to-use platform for reporting, tracking, and resolving
            campus-related complaints with clear workflows and role-based access.
          </p>
        </motion.div>
      </main>
    </div>
  );
}
