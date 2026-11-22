'use client';
import { Badge } from '../ui/Badge';

export function ConnectionStatus({ connected, connecting, pcName, latency }) {
  const getVariant = () => {
    if (connected) return 'success';
    if (connecting) return 'warning';
    return 'danger';
  };

  return (
    <div
      title={connected ? `${pcName || 'PC'} (${latency}ms)` : (connecting ? 'Connecting to PC...' : 'Offline')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        minWidth: 0,
        flexShrink: 1,
        cursor: 'default'
      }}
    >
      <Badge
        variant={getVariant()}
        dot={true}
        pulse={connected}
        size="sm"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          maxWidth: '100%',
          overflow: 'hidden',
          padding: '3px 7px'
        }}
      >
        {connected ? (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            overflow: 'hidden'
          }}>
            <span style={{
              maxWidth: '62px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}>
              {pcName || 'PC'}
            </span>
            <span style={{ opacity: 0.6, flexShrink: 0 }}>•</span>
            <span style={{ flexShrink: 0 }}>{latency}ms</span>
          </span>
        ) : (
          <span>{connecting ? 'Connecting' : 'Offline'}</span>
        )}
      </Badge>
    </div>
  );
}
