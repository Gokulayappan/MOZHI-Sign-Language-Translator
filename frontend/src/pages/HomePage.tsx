/**
 * Home Page Component (Route: /)
 * Dedicated landing and introduction to the continuous translation platform.
 */

import React, { useState } from 'react';
import { Navbar } from '../components/navigation/Navbar';
import { Hero } from '../components/home/Hero';
import { WorkflowPreview } from '../components/home/WorkflowPreview';
import { FeaturesGrid } from '../components/home/FeaturesGrid';
import { LimitationsNotice } from '../components/home/LimitationsNotice';
import { LexiconModal } from '../components/home/LexiconModal';
import { Footer } from '../components/home/Footer';

interface HomePageProps {
  isWsConnected: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({ isWsConnected }) => {
  const [lexiconOpen, setLexiconOpen] = useState<boolean>(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <Navbar
        isWsConnected={isWsConnected}
        onOpenLexicon={() => setLexiconOpen(true)}
      />

      <main style={{ flex: 1 }}>
        <Hero onOpenLexicon={() => setLexiconOpen(true)} />
        <WorkflowPreview />
        <FeaturesGrid />
        <LimitationsNotice />
      </main>

      <Footer />

      <LexiconModal
        isOpen={lexiconOpen}
        onClose={() => setLexiconOpen(false)}
      />
    </div>
  );
};
