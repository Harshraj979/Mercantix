'use client';

import React, { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { DocumentStatus, VendorResponse, VendorStatus } from '@mercantix/contracts';
import {
  Store,
  CheckCircle,
  XCircle,
  Building2,
  FileText,
  Search,
  Loader2,
  ChevronRight,
  X,
} from 'lucide-react';

export default function AdminVendorsPage() {
  const { accessToken } = useAuthStore();
  const [vendors, setVendors] = useState<VendorResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [selectedVendor, setSelectedVendor] = useState<VendorResponse | null>(null);
  const [newStatus, setNewStatus] = useState<VendorStatus>(VendorStatus.APPROVED);
  const [commissionRate, setCommissionRate] = useState<string>('10');
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadVendors = async () => {
    if (!accessToken) return;
    try {
      const res = await apiClient<{ data: VendorResponse[] }>('/vendors/admin/all?limit=50', {
        token: accessToken,
      });
      if (res?.data) {
        setVendors(res.data);
      }
    } catch (err: any) {
      console.error('Failed to load vendors', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, [accessToken]);

  const handleUpdateVendorStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedVendor) return;
    setUpdating(true);
    setFeedback(null);

    try {
      await apiClient(`/vendors/admin/${selectedVendor.id}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({
          status: newStatus,
          commissionRate: parseFloat(commissionRate) || 10,
        }),
      });

      setFeedback('Seller status and commission updated.');
      await loadVendors();
      setSelectedVendor(null);
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to update seller status');
    } finally {
      setUpdating(false);
    }
  };

  const handleVerifyDoc = async (docId: string, status: DocumentStatus) => {
    if (!accessToken) return;
    try {
      await apiClient(`/vendors/admin/documents/${docId}/verify`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ verificationStatus: status }),
      });

      if (selectedVendor && selectedVendor.documents) {
        const updatedDocs = selectedVendor.documents.map((d) =>
          d.id === docId ? { ...d, verificationStatus: status } : d
        );
        setSelectedVendor({ ...selectedVendor, documents: updatedDocs });
      }
      await loadVendors();
    } catch (err: any) {
      alert(err?.message || 'Failed to update document verification');
    }
  };

  const filteredVendors = vendors.filter((v) => {
    const matchesSearch =
      v.storeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      v.slug.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || v.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">Seller approvals</h1>
        <p className="text-[13px] text-ink-secondary mt-0.5">
          Review business details, bank accounts, and verification documents
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-well border border-edge text-[13px] font-medium text-ink">
          {feedback}
        </div>
      )}

      <div className="bg-surface p-3.5 rounded-xl border border-edge flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search store name or slug"
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          {['ALL', 'UNDER_REVIEW', 'APPROVED', 'SUSPENDED', 'REJECTED', 'DRAFT'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 h-8 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-ink text-surface'
                  : 'bg-well text-ink-secondary hover:text-ink'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-edge overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : filteredVendors.length === 0 ? (
          <div className="p-16 text-center text-ink-muted text-[13px]">
            <Store className="h-9 w-9 mx-auto mb-3 opacity-30" strokeWidth={1.5} />
            <p className="font-medium text-ink">No stores found</p>
            <p className="text-[12px] text-ink-muted mt-1">
              Store applications will appear here for review.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-canvas border-b border-edge text-ink-muted text-[12px] font-medium">
                <tr>
                  <th className="px-5 py-3">Store</th>
                  <th className="px-5 py-3">Commission</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Documents</th>
                  <th className="px-5 py-3">Registered</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {filteredVendors.map((vendor) => (
                  <tr key={vendor.id} className="hover:bg-canvas/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">{vendor.storeName}</p>
                      <p className="text-[11px] text-ink-muted font-mono">/{vendor.slug}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-ink tabular-nums">
                      {vendor.commissionRate}%
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono border ${
                          vendor.status === VendorStatus.APPROVED
                            ? 'bg-ok/10 text-ok border-ok/20'
                            : vendor.status === VendorStatus.UNDER_REVIEW
                            ? 'bg-warn/10 text-warn border-warn/20'
                            : vendor.status === VendorStatus.REJECTED
                            ? 'bg-danger/10 text-danger border-danger/20'
                            : 'bg-well text-ink-secondary border-edge'
                        }`}
                      >
                        {vendor.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary">
                      {vendor.documents?.length || 0} document(s)
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted text-[12px]">
                      {new Date(vendor.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setSelectedVendor(vendor);
                          setNewStatus(vendor.status);
                          setCommissionRate(String(vendor.commissionRate));
                        }}
                        className="px-3 h-8 bg-well hover:bg-ink hover:text-surface text-ink rounded-lg text-[12px] font-medium transition-colors inline-flex items-center gap-1"
                      >
                        <span>Review</span>
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedVendor && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl max-w-2xl w-full p-6 border border-edge max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-edge">
              <div>
                <h2 className="font-display text-[18px] font-bold text-ink">Store application review</h2>
                <p className="text-[12px] text-ink-muted font-mono">
                  {selectedVendor.storeName} (/{selectedVendor.slug})
                </p>
              </div>
              <button
                onClick={() => setSelectedVendor(null)}
                className="p-1 text-ink-muted hover:text-ink rounded-lg"
                aria-label="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="py-4 border-b border-edge">
              <h3 className="text-[12px] font-medium text-ink-secondary mb-2.5 flex items-center gap-2">
                <Building2 className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span>Payout bank account</span>
              </h3>
              {selectedVendor.bankAccount ? (
                <div className="bg-canvas p-3.5 rounded-xl border border-edge text-[12px] grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-ink-muted">Account holder</span>
                    <p className="font-medium text-ink">{selectedVendor.bankAccount.accountHolder}</p>
                  </div>
                  <div>
                    <span className="text-ink-muted">Bank</span>
                    <p className="font-medium text-ink">{selectedVendor.bankAccount.bankName}</p>
                  </div>
                  <div>
                    <span className="text-ink-muted">Account number</span>
                    <p className="font-mono text-ink">{selectedVendor.bankAccount.accountNumber}</p>
                  </div>
                  <div>
                    <span className="text-ink-muted">IFSC code</span>
                    <p className="font-mono text-ink">{selectedVendor.bankAccount.ifscCode}</p>
                  </div>
                </div>
              ) : (
                <p className="text-[12px] text-ink-muted">No bank account registered.</p>
              )}
            </div>

            <div className="py-4 border-b border-edge space-y-3">
              <h3 className="text-[12px] font-medium text-ink-secondary flex items-center gap-2">
                <FileText className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                <span>Verification documents</span>
              </h3>

              {(!selectedVendor.documents || selectedVendor.documents.length === 0) ? (
                <p className="text-[12px] text-ink-muted">No documents uploaded.</p>
              ) : (
                <div className="space-y-2">
                  {selectedVendor.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 bg-canvas rounded-xl border border-edge flex items-center justify-between text-[12px]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{doc.documentType}</p>
                        <p className="text-[11px] text-ink-muted font-mono truncate">{doc.storageKey}</p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] border ${
                            doc.verificationStatus === DocumentStatus.VERIFIED
                              ? 'bg-ok/10 text-ok border-ok/20'
                              : doc.verificationStatus === DocumentStatus.REJECTED
                              ? 'bg-danger/10 text-danger border-danger/20'
                              : 'bg-warn/10 text-warn border-warn/20'
                          }`}
                        >
                          {doc.verificationStatus}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleVerifyDoc(doc.id, DocumentStatus.VERIFIED)}
                          className="p-1 hover:bg-ok/10 rounded text-ok"
                          title="Verify document"
                        >
                          <CheckCircle className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyDoc(doc.id, DocumentStatus.REJECTED)}
                          className="p-1 hover:bg-danger/10 rounded text-danger"
                          title="Reject document"
                        >
                          <XCircle className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleUpdateVendorStatus} className="pt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Status *</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as VendorStatus)}
                    className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                  >
                    <option value={VendorStatus.APPROVED}>APPROVED (Allow active selling)</option>
                    <option value={VendorStatus.UNDER_REVIEW}>UNDER_REVIEW (Hold for more docs)</option>
                    <option value={VendorStatus.SUSPENDED}>SUSPENDED (Freeze listings)</option>
                    <option value={VendorStatus.REJECTED}>REJECTED (Deny application)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Commission (%) *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(e.target.value)}
                    className="w-full h-9 px-3 text-[13px] font-mono bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-edge">
                <button
                  type="button"
                  onClick={() => setSelectedVendor(null)}
                  className="px-4 h-9 text-[13px] font-medium text-ink-secondary hover:bg-well rounded-lg transition-colors"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-5 h-9 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium rounded-lg transition-colors"
                >
                  {updating ? 'Saving...' : 'Confirm decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
