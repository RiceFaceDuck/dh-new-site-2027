import { useEffect, useRef } from 'react';

/**
 * R25: Global Shortcuts (F2, F3, F4, Ctrl+Enter, Ctrl+V Slip Paste) + beforeunload guard
 * Uses a ref so window listeners bind once on mount instead of churning on every keystroke.
 */
export function useBillingV2Shortcuts({
  hasItems,
  handleSaveOrder,
  handleSlipUpload,
  customerInputRef,
  firstItemInputRef,
  cashInputRef
}) {
  const latestRef = useRef({
    hasItems,
    handleSaveOrder,
    handleSlipUpload
  });

  useEffect(() => {
    latestRef.current = {
      hasItems,
      handleSaveOrder,
      handleSlipUpload
    };
  }, [hasItems, handleSaveOrder, handleSlipUpload]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (latestRef.current.hasItems) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        customerInputRef.current?.focus();
      } else if (e.key === 'F3') {
        e.preventDefault();
        firstItemInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        cashInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        latestRef.current.handleSaveOrder('Paid');
      }
    };

    const handlePaste = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const clipItems = e.clipboardData?.items;
      if (!clipItems) return;
      for (let i = 0; i < clipItems.length; i += 1) {
        if (clipItems[i].type.includes('image')) {
          const blob = clipItems[i].getAsFile();
          if (blob) latestRef.current.handleSlipUpload(blob);
          break;
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('paste', handlePaste);
    };
  }, [customerInputRef, firstItemInputRef, cashInputRef]);
}
