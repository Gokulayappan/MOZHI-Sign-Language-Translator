/**
 * Application Shell & Routing Configuration
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { TranslatorPage } from './pages/TranslatorPage';
import { VideoLabPage } from './pages/VideoLabPage';
import { TranslationStreamClient } from './services/websocket';

// Shared WebSocket instance
const streamClient = new TranslationStreamClient('ws://localhost:8765');

export const App: React.FC = () => {
  const [isWsConnected, setIsWsConnected] = useState<boolean>(false);

  useEffect(() => {
    streamClient.connect(
      () => {},
      () => {},
      (connected) => setIsWsConnected(connected)
    );

    return () => {
      streamClient.disconnect();
    };
  }, []);

  return (
    <HashRouter>
      <Routes>
        <Route
          path="/"
          element={<HomePage isWsConnected={isWsConnected} />}
        />
        <Route
          path="/translator"
          element={
            <TranslatorPage
              streamClient={streamClient}
              isWsConnected={isWsConnected}
            />
          }
        />
        <Route
          path="/video-lab"
          element={<VideoLabPage isWsConnected={isWsConnected} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
};

export default App;
