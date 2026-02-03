import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Button } from '../components/ui/button';

const faqs = [
  { q: 'How do I submit a complaint?', a: 'Log in as a student, go to Raise Complaint, fill the form with category, title, description, and priority. You can also attach files.' },
  { q: 'Can I submit anonymously?', a: 'Yes. Check the "Submit anonymously" option when raising a complaint.' },
  { q: 'How do I track my complaint?', a: 'Go to My Complaints. Click on a complaint to see its status and timeline.' },
  { q: 'When can I give feedback?', a: 'After your complaint is marked Resolved, you can submit a rating and comment from the complaint detail page.' },
];

export default function Help() {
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
          <h1 className="font-heading text-3xl font-bold">Help / FAQ</h1>
          <div className="mt-8 space-y-6">
            {faqs.map((faq, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800"
              >
                <h3 className="font-heading font-semibold text-slate-900 dark:text-white">
                  {faq.q}
                </h3>
                <p className="mt-2 text-slate-600 dark:text-slate-400">{faq.a}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
