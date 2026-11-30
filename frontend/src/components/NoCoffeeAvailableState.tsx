interface Props {
  onRefresh: () => void;
  refreshing?: boolean;
}

export default function NoCoffeeAvailableState({ onRefresh, refreshing }: Props) {
  return (
    <div
      style={{
        maxWidth: 560,
        margin: '28px auto',
        padding: '40px 28px',
        borderRadius: 18,
        background: 'var(--bg-card)',
        border: '1px solid var(--portal-accent-border)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.3)',
        textAlign: 'center',
        color: 'var(--text-1)',
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          margin: '0 auto 18px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #c87f3d, #6b3a1f)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 34,
          boxShadow: '0 8px 20px rgba(200, 127, 61, 0.25)',
        }}
      >
        ☕
      </div>
      <h3
        style={{
          margin: '0 0 10px',
          fontSize: 21,
          fontWeight: 800,
          color: 'var(--text-1)',
          letterSpacing: '-0.01em',
        }}
      >
        Fresh coffee is on its way.
      </h3>
      <p
        style={{
          margin: '0 0 24px',
          fontSize: 14,
          lineHeight: 1.6,
          color: 'var(--text-2)',
        }}
      >
        There are currently no coffee selections available for ordering. We&apos;re preparing our next batch of carefully roasted coffee. Please check back soon.
      </p>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="portal-btn-primary"
      >
        {refreshing ? 'Checking Availability...' : '↻ Refresh Availability'}
      </button>
    </div>
  );
}
