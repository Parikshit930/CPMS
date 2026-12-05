import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';

export default function About() {
  return (
    <div className="relative min-h-screen bg-[#FBF9F6]/85 text-[#1B1C1A] dark:bg-[#131412]/90 dark:text-[#E4E2DF]">
      <AmbientBackdrop />
      <header className="sticky top-0 z-40 border-b border-white/15 bg-gradient-to-r from-[#4A2B2F] via-[#5C162E] to-[#751C3A] md:backdrop-blur-md text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="font-headline text-xl font-semibold text-white">
            KRMU Problem Management System
          </Link>
          <Link to="/">
            <Button variant="outline" size="sm" className="border-white/30 text-white hover:bg-white/10">Back to Home</Button>
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: easeSmooth }}
          className="glass-box p-8 space-y-6"
        >
          <div>
            <h1 className="font-headline text-3xl font-bold">About Us</h1>
            <p className="mt-3 text-[#44474D] dark:text-[#C4C6CE] leading-relaxed">
              The KRMU Smart College Problem Management System is designed to streamline
              how students report issues and how the administration tracks and resolves them.
              We aim to make campus life better through transparency, accountability, and
              timely resolution.
            </p>
          </div>
          <div className="glass-subtle p-5">
            <h2 className="font-heading text-xl font-semibold">Our Mission</h2>
            <p className="mt-2 text-[#44474D] dark:text-[#C4C6CE] leading-relaxed">
              To provide a single, easy-to-use platform for reporting, tracking, and resolving
              campus-related complaints with clear workflows and role-based access.
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
