import React from 'react';
import HeroSection from '../components/HeroSection';
import DifferentiationPillars from '../components/landing/DifferentiationPillars';
import HowItWorksSection from '../components/landing/HowItWorksSection';
import ProductShowcase from '../components/landing/ProductShowcase';
import ComparisonMatrix from '../components/landing/ComparisonMatrix';
import FinalCtaBanner from '../components/landing/FinalCtaBanner';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-bg-page text-text-primary selection:bg-brand-teal selection:text-white">
      {/* 1. Hero Section with SaaS Command Center Preview */}
      <HeroSection />

      {/* 2. Six Product Differentiation Pillars */}
      <DifferentiationPillars />

      {/* 3. Three-Step How It Works Flow */}
      <HowItWorksSection />

      {/* 4. Interactive Feature Showcase / Tabbed Demo */}
      <ProductShowcase />

      {/* 5. Why AI ScholarTwin Comparison Matrix */}
      <ComparisonMatrix />

      {/* 6. High-Converting Final Call to Action */}
      <FinalCtaBanner />
    </div>
  );
}
