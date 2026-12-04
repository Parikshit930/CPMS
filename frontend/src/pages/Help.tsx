import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';
import { AmbientBackdrop } from '../components/ui/motion';
import { easeSmooth } from '../lib/motion';

const faqs = [
  { q: 'How do I submit a complaint?', a: 'Log in as a student, go to Raise Complaint, fill the form with category, title, description, and priority. You can also attach files.' },
  { q: 'Can I submit anonymously?', a: 'Yes. Check the "Submit anonymously" option when raising a complaint.' },
  { q: 'How do I track my complaint?', a: 'Go to My Complaints. Click on a complaint to see its status and timeline.' },
  { q: 'When can I give feedback?', a: 'After your complaint is marked Resolved, you can submit a rating and comment from the complaint detail page.' },
];

export default function Help() {
  return (
    <div className="relative min-h-screen bg-[#FBF9F6]/85 text-[#1B1C1A] dark:bg-[#131412]/90 dark:text-[#E4E2DF]">
      <AmbientBackdrop />
      <header className="sticky top-0 z-40 border-b-2 border-[#F59E0B] bg-gradient-to-r from-[#4338CA]/95 via-[#6D28D9]/95 to-[#DB2777]/90 backdrop-blur-xl text-white dark:from-[#1E1B4B]/95 dark:via-[#4C1D95]/90 dark:to-[#831843]/85">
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
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: easeSmooth }}
        >
          <h1 className="font-headline text-3xl font-bold">Help / FAQ</h1>
          <div className="mt-8 space-y-4">
            {faqs.map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07, duration: 0.32, ease: easeSmooth }}
                whileHover={{ y: -2 }}
                className="glass-box-hover p-6"
              >
                <h3 className="font-heading font-semibold text-[#1B1C1A] dark:text-white">
                  {faq.q}
                </h3>
                <p className="mt-2 text-sm text-[#44474D] dark:text-[#C4C6CE]">{faq.a}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
