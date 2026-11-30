import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Button from '../ui/Button';

export default function FinalCtaBanner() {
  const { isAuthenticated } = useAuth();

  return (
    <section className="py-20 sm:py-28 relative overflow-hidden bg-brand-navy text-white transition-colors">
      {/* Decorative Glow Elements */}
      <div className="absolute top-0 right-1/4 w-[600px] h-[350px] bg-brand-teal/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-[500px] h-[300px] bg-brand-gold/15 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-teal/20 text-brand-teal-light text-xs font-semibold border border-brand-teal/40">
          Ready for Academic Excellence
        </span>

        <h2 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-tight max-w-4xl mx-auto">
          Transform How You Learn, Code, and Build Your Engineering Career.
        </h2>

        <p className="max-w-2xl mx-auto text-sm sm:text-base md:text-lg text-slate-300 leading-relaxed">
          Join ambitious computer science students using AI ScholarTwin to master their coursework, ace technical interviews, and build industry-ready skills.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          {isAuthenticated ? (
            <Link to="/dashboard">
              <Button
                variant="primary"
                size="lg"
                className="bg-brand-teal hover:bg-brand-teal-hover text-white shadow-xl shadow-brand-teal/30 px-8 py-3.5 text-base font-bold"
              >
                Go to Command Center →
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/register">
                <Button
                  variant="primary"
                  size="lg"
                  className="bg-brand-teal hover:bg-brand-teal-hover text-white shadow-xl shadow-brand-teal/30 px-8 py-3.5 text-base font-bold"
                >
                  Get Started Free — No Credit Card Required
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  variant="secondary"
                  size="lg"
                  className="bg-white/10 hover:bg-white/20 text-white border-white/20 px-6 py-3.5 text-sm font-medium"
                >
                  Sign In to Workspace
                </Button>
              </Link>
            </>
          )}
        </div>

        <p className="text-xs text-slate-400 pt-2">
          Strict data privacy • Tenant isolation • 100MB Multi-format support
        </p>
      </div>
    </section>
  );
}
