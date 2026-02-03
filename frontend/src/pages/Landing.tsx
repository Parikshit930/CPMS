import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FileText, Shield, BarChart3, MessageSquare, GraduationCap, Building2, ArrowRight } from 'lucide-react';

const features = [
  { icon: FileText, title: 'Report Issues', desc: 'Submit complaints easily with categories and priority levels.' },
  { icon: Shield, title: 'Track Status', desc: 'Real-time tracking of your complaint from submission to resolution.' },
  { icon: BarChart3, title: 'Analytics', desc: 'Transparent reporting and analytics for campus authorities.' },
  { icon: MessageSquare, title: 'Feedback', desc: 'Rate and comment after resolution to improve services.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-emerald-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 font-body">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-700/50 dark:bg-slate-900/90 sticky top-0 z-50">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <span className="font-heading text-xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">KRMU Problem Mgmt</span>
          <nav className="flex items-center gap-6">
            <Link to="/about" className="text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors">About</Link>
            <Link to="/help" className="text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors">Help</Link>
            <Link to="/contact" className="text-sm font-medium text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors">Contact</Link>
          </nav>
        </div>
      </header>
      <main>
        <section className="relative overflow-hidden px-4 py-20 sm:py-28">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mx-auto max-w-4xl text-center">
            <h1 className="font-heading text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              Report. Track. Resolve.
            </h1>
            <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">Making Campus Life Better</p>
            <p className="mt-2 text-slate-500 dark:text-slate-500">KRMU Smart College Problem Management System</p>
          </motion.div>

          {/* Two Portal Cards */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mx-auto max-w-4xl mt-16 grid gap-8 sm:grid-cols-2"
          >
            <Link to="/login/student" className="group">
              <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 p-8 shadow-lg hover:shadow-xl hover:border-emerald-400 dark:hover:border-emerald-600 transition-all duration-300 h-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="relative">
                  <div className="w-16 h-16 rounded-xl bg-emerald-500 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <GraduationCap className="h-8 w-8 text-white" />
                  </div>
                  <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">Student Portal</h2>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">Raise complaints, track status, and get your issues resolved.</p>
                  <div className="mt-6 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                    Sign In / Sign Up <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>

            <Link to="/login/admin" className="group">
              <div className="relative overflow-hidden rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 p-8 shadow-lg hover:shadow-xl hover:border-amber-400 dark:hover:border-amber-600 transition-all duration-300 h-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="relative">
                  <div className="w-16 h-16 rounded-xl bg-amber-500 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    <Building2 className="h-8 w-8 text-white" />
                  </div>
                  <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">Department Portal</h2>
                  <p className="mt-2 text-slate-600 dark:text-slate-400">Manage complaints, update status, and resolve student issues.</p>
                  <div className="mt-6 flex items-center gap-2 text-amber-600 dark:text-amber-400 font-semibold">
                    Sign In / Register <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        </section>

        <section className="border-t border-slate-200 dark:border-slate-700/50 bg-white/50 dark:bg-slate-900/50 px-4 py-20">
          <div className="mx-auto max-w-6xl">
            <h2 className="font-heading text-3xl font-bold text-center text-slate-900 dark:text-white">Why use our system?</h2>
            <p className="mx-auto mt-2 max-w-2xl text-center text-slate-600 dark:text-slate-400">A single platform for students and department staff to manage campus issues.</p>
            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f, i) => (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-6 shadow-md hover:shadow-lg hover:border-emerald-200 dark:hover:border-emerald-800 transition-all"
                >
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                    <f.icon className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="mt-4 font-heading font-semibold text-slate-900 dark:text-white">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{f.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-200 dark:border-slate-700/50 bg-slate-50 dark:bg-slate-900/80 px-4 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <span className="font-heading font-semibold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">KRMU Problem Mgmt</span>
          <div className="flex gap-6">
            <Link to="/privacy" className="text-sm text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400">Privacy</Link>
            <Link to="/terms" className="text-sm text-slate-600 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
