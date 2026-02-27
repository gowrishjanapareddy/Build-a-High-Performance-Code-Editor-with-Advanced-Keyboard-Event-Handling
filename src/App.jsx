import React, { useState } from 'react';
import Editor from './components/Editor';
import Dashboard from './components/Dashboard';

function App() {
  const [logs, setLogs] = useState([]);

  const handleLogEvent = (eventData) => {
    setLogs(prev => [...prev, { ...eventData, timestamp: Date.now() }]);
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>Advanced Event Handling Editor</h1>
      </header>
      <main className="main-content">
        <Editor onLogEvent={handleLogEvent} />
        <Dashboard logs={logs} />
      </main>
    </div>
  );
}

export default App;
