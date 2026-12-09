import { createContext, useCallback, useContext, useState } from 'react';
import ContactSupportDialog from './ContactSupportDialog';

/**
 * @typedef {{
 *   isOpen: boolean,
 *   openContactSupport: (defaultTopic?: string) => void,
 *   closeContactSupport: () => void,
 * }} SupportDialogContextValue
 */

const SupportDialogContext = createContext(/** @type {SupportDialogContextValue | null} */ (null));

/**
 * SupportDialogProvider — Mounts the single canonical ContactSupportDialog instance
 * at the application root so every Shell and Help view shares one dialog state without duplicates.
 */
export function SupportDialogProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [defaultTopic, setDefaultTopic] = useState('');

  const openContactSupport = useCallback((topic = '') => {
    setDefaultTopic(typeof topic === 'string' ? topic : '');
    setIsOpen(true);
  }, []);

  const closeContactSupport = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <SupportDialogContext.Provider value={{ isOpen, openContactSupport, closeContactSupport }}>
      {children}
      <ContactSupportDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        defaultTopic={defaultTopic}
      />
    </SupportDialogContext.Provider>
  );
}

/**
 * Hook returning the unified global Contact Support dialog trigger & close controls.
 * @returns {SupportDialogContextValue}
 */
export function useSupportDialog() {
  const ctx = useContext(SupportDialogContext);
  if (!ctx) {
    return {
      isOpen: false,
      openContactSupport: () => {},
      closeContactSupport: () => {},
    };
  }
  return ctx;
}
