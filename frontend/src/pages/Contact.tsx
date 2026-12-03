import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';

export default function Contact() {
  return (
    <div className="min-h-screen bg-[#FBF9F6] text-[#1B1C1A] dark:bg-[#131412] dark:text-[#E4E2DF]">
      <header className="border-b-2 border-[#805600] bg-[#0B1F3A] text-white dark:bg-[#0E0E0D]">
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
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="font-headline text-3xl font-bold">Contact</h1>
          <p className="mt-4 text-[#44474D] dark:text-[#C4C6CE]">
            For support or queries regarding the Problem Management System, please reach out to your
            assigned Department Office or the Campus IT Helpdesk.
          </p>
          <div className="mt-8 rounded-xl border border-[#C4C6CE] bg-white p-6 dark:border-[#44474D] dark:bg-[#1F201E]">
            <p className="font-semibold text-[#1B1C1A] dark:text-[#E4E2DF]">K.R. Mangalam University · Sohna Road, Gurugram</p>
            <p className="mt-1 text-sm text-[#44474D] dark:text-[#C4C6CE]">
              Submit a grievance directly through the Student Portal for department-specific tracking.
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
