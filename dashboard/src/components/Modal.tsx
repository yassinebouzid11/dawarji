import React, { FormEvent, useEffect, useState } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit?: (data: any) => void;
  children: React.ReactNode;
  loading?: boolean;
  hideFooter?: boolean;
  submitLabel?: string;
}

const Modal = ({ open, title, onClose, onSubmit, children, loading, hideFooter, submitLabel = 'Save' }: ModalProps) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg">
        <h2 className="mb-4 text-xl font-bold">{title}</h2>
        {hideFooter ? (
          <>
            {children}
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-slate-300 px-3 py-2 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              onSubmit?.(null);
            }}
          >
            {children}
            <div className="mt-6 flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded bg-blue-600 px-3 py-2 text-white hover:bg-blue-700 disabled:bg-blue-300"
              >
                {loading ? 'Saving...' : submitLabel}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded border border-slate-300 px-3 py-2 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default Modal;
