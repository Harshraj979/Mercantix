'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { VendorResponse } from '@mercantix/contracts';
import {
  Store,
  Building2,
  FileText,
  CheckCircle,
  AlertCircle,
  Loader2,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

export default function VendorApplyPage() {
  const router = useRouter();
  const { accessToken } = useAuthStore();
  const [vendor, setVendor] = useState<VendorResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [storeName, setStoreName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');

  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  const [docType, setDocType] = useState('PAN_CARD');
  const [storageKey, setStorageKey] = useState('');

  const fetchProfile = async () => {
    if (!accessToken) return;
    try {
      const data = await apiClient<VendorResponse>('/vendors/me/profile', {
        token: accessToken,
      });
      setVendor(data);
      setStoreName(data.storeName || '');
      setSlug(data.slug || '');
      setDescription(data.description || '');
      if (data.bankAccount) {
        setAccountHolder(data.bankAccount.accountHolder || '');
        setBankName(data.bankAccount.bankName || '');
        setAccountNumber(data.bankAccount.accountNumber || '');
        setIfscCode(data.bankAccount.ifscCode || '');
      }
    } catch {
      // Profile does not exist yet (draft)
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [accessToken]);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const created = await apiClient<VendorResponse>('/vendors/me', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ storeName, slug: slug || undefined, description }),
      });
      setVendor(created);
      setMessage({ text: 'Store profile created.', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to create store', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await apiClient('/vendors/me/bank-account', {
        method: 'PUT',
        token: accessToken,
        body: JSON.stringify({ accountHolder, bankName, accountNumber, ifscCode }),
      });
      await fetchProfile();
      setMessage({ text: 'Payout bank account saved.', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to save bank account', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !storageKey) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await apiClient('/vendors/me/documents', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ documentType: docType, storageKey }),
      });
      setStorageKey('');
      await fetchProfile();
      setMessage({ text: 'KYC document submitted.', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err?.message || 'Failed to register document', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForReview = async () => {
    if (!accessToken) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const updated = await apiClient<VendorResponse>('/vendors/me/submit', {
        method: 'POST',
        token: accessToken,
      });
      setVendor(updated);
      setMessage({ text: 'Application submitted for review.', type: 'success' });
    } catch (err: any) {
      setMessage({ text: err?.message || 'Submission failed. Ensure bank and KYC docs are added.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">Store & KYC</h1>
        <p className="text-[13px] text-ink-secondary mt-0.5">
          Set up your storefront details, payout account, and verification documents
        </p>
      </div>

      {vendor && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            vendor.status === 'APPROVED'
              ? 'bg-ok/10 border-ok/20 text-ink'
              : vendor.status === 'REJECTED'
              ? 'bg-danger/10 border-danger/20 text-ink'
              : 'bg-warn/10 border-warn/20 text-ink'
          }`}
        >
          <div className="flex items-start gap-3">
            {vendor.status === 'APPROVED' ? (
              <CheckCircle className="h-5 w-5 text-ok flex-shrink-0 mt-0.5" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="h-5 w-5 text-warn flex-shrink-0 mt-0.5" strokeWidth={1.5} />
            )}
            <div>
              <p className="text-[13px] font-semibold">Status: {vendor.status}</p>
              <p className="text-[12px] text-ink-secondary mt-0.5">
                {vendor.status === 'APPROVED'
                  ? 'Your store is active and ready to sell.'
                  : vendor.status === 'UNDER_REVIEW'
                  ? 'Your application is being reviewed.'
                  : 'Complete all steps below and submit for review.'}
              </p>
            </div>
          </div>
          {vendor.status === 'APPROVED' && (
            <button
              onClick={() => router.push('/vendor/dashboard')}
              className="px-4 h-9 bg-ok text-white rounded-lg text-[12px] font-medium flex-shrink-0"
            >
              Open overview
            </button>
          )}
        </div>
      )}

      {message && (
        <div
          className={`p-3 rounded-xl text-[13px] font-medium border ${
            message.type === 'success'
              ? 'bg-ok/10 text-ok border-ok/20'
              : 'bg-danger/10 text-danger border-danger/20'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Step 1: Store Details */}
      <div className="bg-surface rounded-2xl border border-edge p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-9 w-9 rounded-lg bg-well text-ink flex items-center justify-center">
            <Store className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="font-display text-[17px] font-bold text-ink">1. Store details</h2>
            <p className="text-[12px] text-ink-muted">Public name and description for your shop</p>
          </div>
        </div>

        <form onSubmit={handleCreateStore} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Store name *</label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => {
                  setStoreName(e.target.value);
                  if (!slug) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
                }}
                disabled={Boolean(vendor)}
                className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
                placeholder="Apex Electronics"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Store URL slug</label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                disabled={Boolean(vendor)}
                className="w-full h-9 px-3 text-[13px] font-mono bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
                placeholder="apex-electronics"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={vendor?.status === 'UNDER_REVIEW'}
              className="w-full p-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
              placeholder="What your store makes or curates"
            />
          </div>

          {!vendor && (
            <button
              type="submit"
              disabled={submitting}
              className="px-5 h-9 bg-accent hover:bg-accent-hover text-white rounded-lg text-[13px] font-medium transition-colors"
            >
              {submitting ? 'Saving...' : 'Create store'}
            </button>
          )}
        </form>
      </div>

      {/* Step 2: Payout Bank Account */}
      <div className="bg-surface rounded-2xl border border-edge p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-9 w-9 rounded-lg bg-well text-ink flex items-center justify-center">
            <Building2 className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="font-display text-[17px] font-bold text-ink">2. Payout bank account</h2>
            <p className="text-[12px] text-ink-muted">Where your sales settlements are deposited</p>
          </div>
        </div>

        <form onSubmit={handleSaveBank} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Account holder *</label>
              <input
                type="text"
                required
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                disabled={!vendor || vendor.status === 'UNDER_REVIEW'}
                className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
                placeholder="Legal name or entity"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Bank name *</label>
              <input
                type="text"
                required
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                disabled={!vendor || vendor.status === 'UNDER_REVIEW'}
                className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
                placeholder="HDFC Bank"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Account number *</label>
              <input
                type="text"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                disabled={!vendor || vendor.status === 'UNDER_REVIEW'}
                className="w-full h-9 px-3 text-[13px] font-mono bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
                placeholder="Account number"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">IFSC code *</label>
              <input
                type="text"
                required
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value)}
                disabled={!vendor || vendor.status === 'UNDER_REVIEW'}
                className="w-full h-9 px-3 text-[13px] font-mono bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink disabled:opacity-60"
                placeholder="HDFC0001234"
              />
            </div>
          </div>

          {vendor && vendor.status !== 'UNDER_REVIEW' && (
            <button
              type="submit"
              disabled={submitting}
              className="px-5 h-9 bg-ink hover:bg-ink/90 text-surface rounded-lg text-[13px] font-medium transition-colors"
            >
              {submitting ? 'Saving...' : 'Save bank details'}
            </button>
          )}
        </form>
      </div>

      {/* Step 3: Verification Documents */}
      <div className="bg-surface rounded-2xl border border-edge p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="h-9 w-9 rounded-lg bg-well text-ink flex items-center justify-center">
            <FileText className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="font-display text-[17px] font-bold text-ink">3. Verification documents</h2>
            <p className="text-[12px] text-ink-muted">Tax and business identification credentials</p>
          </div>
        </div>

        {vendor?.documents && vendor.documents.length > 0 && (
          <div className="mb-5 space-y-2">
            <p className="text-[12px] font-medium text-ink-secondary">Submitted documents</p>
            <div className="space-y-2">
              {vendor.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-canvas border border-edge text-[12px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="h-4 w-4 text-ink-secondary flex-shrink-0" strokeWidth={1.5} />
                    <span className="font-medium text-ink">{doc.documentType}</span>
                    <span className="text-ink-muted font-mono truncate">({doc.storageKey})</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono text-[10px] border flex-shrink-0 ${
                      doc.verificationStatus === 'VERIFIED'
                        ? 'bg-ok/10 text-ok border-ok/20'
                        : doc.verificationStatus === 'REJECTED'
                        ? 'bg-danger/10 text-danger border-danger/20'
                        : 'bg-warn/10 text-warn border-warn/20'
                    }`}
                  >
                    {doc.verificationStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {vendor && vendor.status !== 'UNDER_REVIEW' && (
          <form onSubmit={handleAddDocument} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Document type *</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                >
                  <option value="PAN_CARD">Permanent Account Number (PAN)</option>
                  <option value="GSTIN_CERTIFICATE">GSTIN Certificate</option>
                  <option value="INCORPORATION_CERTIFICATE">Certificate of Incorporation</option>
                  <option value="PASSPORT_OR_ID">Government Photo ID</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Document reference *</label>
                <input
                  type="text"
                  required
                  value={storageKey}
                  onChange={(e) => setStorageKey(e.target.value)}
                  className="w-full h-9 px-3 text-[13px] font-mono bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                  placeholder="s3://mercantix-kyc/pan-ABCDE1234F.pdf"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 h-9 bg-ink hover:bg-ink/90 text-surface rounded-lg text-[13px] font-medium transition-colors"
            >
              {submitting ? 'Adding...' : 'Add document'}
            </button>
          </form>
        )}
      </div>

      {vendor && vendor.status === 'DRAFT' && (
        <div className="p-6 rounded-2xl bg-ink text-surface flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-[18px] font-bold">Ready to submit?</h3>
            <p className="text-[13px] text-surface/75 mt-0.5">
              Our team typically reviews store applications within 24 business hours.
            </p>
          </div>
          <button
            onClick={handleSubmitForReview}
            disabled={submitting}
            className="px-5 h-10 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg text-[13px] inline-flex items-center gap-2 transition-colors flex-shrink-0"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" strokeWidth={1.75} />}
            <span>Submit application</span>
          </button>
        </div>
      )}
    </div>
  );
}
