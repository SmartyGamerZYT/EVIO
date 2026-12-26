import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Wallet,
  PlusCircle,
  Smartphone,
  CreditCard,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface WalletModalProps {
  onClose: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({ onClose }) => {
  const { currentUser, formatCurrency, topUpWallet, paymentRequests } = useApp();
  const [topUpAmount, setTopUpAmount] = useState<number>(1000);
  const [paymentOption, setPaymentOption] = useState<'upi' | 'card'>('upi');
  const [showSuccess, setShowSuccess] = useState(false);

  const handleTopUp = () => {
    if (!Number.isFinite(topUpAmount) || topUpAmount <= 0) return;
    topUpWallet(topUpAmount);
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
    }, 3000);
  };

  const myPayments = paymentRequests.filter(p => p.userId === currentUser?.id).slice(0, 5);

  const modal = (
    <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 font-sans" onClick={onClose}>
      <div className="bg-white border border-[#BAE6FD] rounded-card w-full max-w-md p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <button
          type="button"
          aria-label="Close wallet"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] shadow-xs"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6">
          <div className="flex items-center gap-2 text-xs text-[#64748B] uppercase tracking-wider font-mono font-bold mb-1">
            <Wallet className="w-4 h-4 text-[#0284C7]" />
            <span>Evio Wallet Balance</span>
          </div>
          <div className="font-mono text-[32px] font-bold text-[#0F172A] tracking-tight">
            {formatCurrency(currentUser?.walletBalance || 0)}
          </div>
        </div>

        <div className="bg-[#F0F9FF] border border-[#BAE6FD] rounded-2xl p-4 mb-6 space-y-4 font-mono shadow-xs">
          <span className="text-xs font-bold text-[#0F172A] block uppercase">Request Top-Up</span>

          <div className="grid grid-cols-3 gap-2">
            {[500, 1000, 2000].map(amt => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopUpAmount(amt)}
                className={`py-2 rounded-xl border text-xs font-bold transition-all ${
                  topUpAmount === amt
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-xs'
                    : 'bg-white border-[#CBD5E1] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                +{formatCurrency(amt)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setPaymentOption('upi')}
              className={`p-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                paymentOption === 'upi' ? 'bg-white border-[#0284C7] text-[#0284C7] font-bold shadow-xs' : 'bg-white/70 border-[#CBD5E1] text-[#64748B]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>UPI</span>
            </button>
            <button
              type="button"
              onClick={() => setPaymentOption('card')}
              className={`p-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                paymentOption === 'card' ? 'bg-white border-[#0284C7] text-[#0284C7] font-bold shadow-xs' : 'bg-white/70 border-[#CBD5E1] text-[#64748B]'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 text-[#0284C7]" />
              <span>Card</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleTopUp}
            className="w-full py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs tracking-wider shadow-sm shadow-[#0284C7]/20 active:scale-98 transition-all flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>REQUEST {formatCurrency(topUpAmount)}</span>
          </button>

          {showSuccess && (
            <div className="p-2.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#16A34A] text-xs font-bold text-center flex items-center justify-center gap-1.5 font-mono">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Top-up request sent for admin verification</span>
            </div>
          )}
        </div>

        <div>
          <span className="text-xs uppercase font-mono font-bold text-[#64748B] tracking-wider block mb-3">
            Payment Requests
          </span>
          {myPayments.length === 0 ? (
            <p className="text-xs font-mono text-[#64748B]">No wallet or payment requests yet.</p>
          ) : (
            <div className="space-y-2 font-mono">
              {myPayments.map(tx => (
                <div key={tx.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs shadow-xs">
                  <div>
                    <span className="font-bold text-[#0F172A] block capitalize">{tx.kind.replace('_', ' ')}</span>
                    <span className="text-[10px] text-[#64748B]">{new Date(tx.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-[#0F172A] block">{formatCurrency(tx.amount)}</span>
                    <span className={`text-[10px] font-bold uppercase ${
                      tx.status === 'verified' ? 'text-[#16A34A]' : tx.status === 'rejected' ? 'text-[#DC2626]' : 'text-[#D97706]'
                    }`}>
                      {tx.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
