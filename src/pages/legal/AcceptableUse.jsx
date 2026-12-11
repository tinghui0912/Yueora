import { Navigate } from 'react-router-dom';

/**
 * Legacy compatibility component — Acceptable Use rules are integrated directly
 * into Terms of Service at /legal/terms#acceptable-use.
 */
export default function AcceptableUse() {
  return <Navigate to="/legal/terms#acceptable-use" replace />;
}
