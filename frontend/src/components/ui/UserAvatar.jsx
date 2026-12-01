import React, { useState, useEffect } from 'react';
import { resolveUrl } from '../../services/api';

/**
 * Displays a user's avatar image with automatic fallback to initials if missing or unreachable
 * (for example, after ephemeral container restarts).
 */
export default function UserAvatar({
  src,
  name,
  fallbackText,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  alt,
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const resolved = src ? resolveUrl(src) : '';

  useEffect(() => {
    setFailedSrc(null);
  }, [resolved]);

  const initial = fallbackText || name?.charAt(0)?.toUpperCase() || 'U';
  const showImage = Boolean(resolved) && failedSrc !== resolved;

  return (
    <div className={className}>
      {showImage ? (
        <img
          src={resolved}
          alt={alt || name || 'User'}
          className={imgClassName}
          onError={() => setFailedSrc(resolved)}
        />
      ) : (
        initial
      )}
    </div>
  );
}
