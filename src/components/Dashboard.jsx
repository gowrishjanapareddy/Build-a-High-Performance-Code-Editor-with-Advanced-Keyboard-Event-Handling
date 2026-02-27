import React, { useRef, useEffect } from 'react';

const Dashboard = ({ logs }) => {
    const listRef = useRef(null);

    // Auto-scroll to bottom when new logs are added
    useEffect(() => {
        if (listRef.current) {
            listRef.current.scrollTop = listRef.current.scrollHeight;
        }
    }, [logs]);

    return (
        <div className="dashboard-panel" data-test-id="event-dashboard">
            <div className="panel-header">
                <h2>Event Dashboard</h2>
                <div className="actions">
                    <span className="badge debug">Real-time</span>
                </div>
            </div>
            <div className="log-container">
                <div className="log-list" data-test-id="event-log-list" ref={listRef}>
                    {logs.length === 0 && (
                        <div className="empty-state">
                            <p>No events logged yet.</p>
                            <span>Start interacting with the editor!</span>
                        </div>
                    )}
                    {logs.map((log, i) => (
                        <div key={i} className="log-entry" data-test-id="event-log-entry">
                            <div className="log-time">
                                {new Date(log.timestamp).toLocaleTimeString([], { hour12: false, fractionalSecondDigits: 3 })}
                            </div>
                            <div className={`log-type ${log.type.includes('Action') ? 'action' : ''}`}>
                                {log.type}
                            </div>
                            <div className="log-details">
                                <span className="log-key">Key: <strong>{log.key === ' ' ? 'Space' : log.key}</strong></span>
                                {log.code && <span className="log-code">Code: {log.code}</span>}
                                {log.modifiers && <span className="log-modifiers">Mods: {log.modifiers}</span>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
