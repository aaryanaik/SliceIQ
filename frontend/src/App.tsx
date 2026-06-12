import { useState, useEffect } from 'react';
import { AuthState, Customer, Toast } from './types';
import Login from './components/Login';
import Chat from './components/Chat';
import ToastContainer from './components/Toast';

export default function App() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage on mount
  useEffect(() => {
    const token = localStorage.getItem('sliceiq_token');
    const raw = localStorage.getItem('sliceiq_customer');
    if (token && raw) {
      try {
        const customer = JSON.parse(raw) as Customer;
        setAuth({ token, customer });
      } catch {
        localStorage.removeItem('sliceiq_token');
        localStorage.removeItem('sliceiq_customer');
      }
    }
    setLoading(false);
  }, []);

  function handleAuth(newAuth: AuthState) {
    setAuth(newAuth);
  }

  function handleLogout() {
    localStorage.removeItem('sliceiq_token');
    localStorage.removeItem('sliceiq_customer');
    setAuth(null);
  }

  function addToast(message: string, type: Toast['type'] = 'error') {
    const id = `toast-${Date.now()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }

  function removeToast(id: string) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-4xl animate-pulse">🍕</div>
      </div>
    );
  }

  return (
    <>
      {auth ? (
        <Chat customer={auth.customer} onLogout={handleLogout} />
      ) : (
        <Login onAuth={handleAuth} onError={(msg) => addToast(msg, 'error')} />
      )}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </>
  );
}
