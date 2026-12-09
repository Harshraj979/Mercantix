'use client';

import React, { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/use-auth-store';
import { apiClient } from '@/lib/api-client';
import { CategoryResponse, ProductResponse, ProductStatus } from '@mercantix/contracts';
import {
  Package,
  Plus,
  Search,
  Trash2,
  Loader2,
  X,
} from 'lucide-react';

export default function VendorProductsPage() {
  const { accessToken } = useAuthStore();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [description, setDescription] = useState('');
  const [imageKey, setImageKey] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [tagsInput, setTagsInput] = useState('');

  const loadData = async () => {
    if (!accessToken) return;
    try {
      const [prodRes, catRes] = await Promise.all([
        apiClient<{ data: ProductResponse[] }>('/products/vendor/me?limit=50', { token: accessToken }),
        apiClient<CategoryResponse[]>('/categories'),
      ]);
      if (prodRes?.data) setProducts(prodRes.data);
      if (catRes) {
        setCategories(catRes);
        if (catRes.length > 0 && !categoryId) {
          setCategoryId(catRes[0].id);
        }
      }
    } catch (err: any) {
      console.error('Failed to load vendor products', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [accessToken]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !accessToken) return;
    setUploadingImage(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/v1/uploads', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Upload failed');
      setImageKey(data.url);
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Image upload failed', type: 'error' });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !categoryId) return;
    setSubmitting(true);
    setFeedback(null);

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const images = imageKey
      ? [{ storageKey: imageKey, altText: name, position: 0 }]
      : [];

    try {
      await apiClient('/products', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          name,
          categoryId,
          price: parseFloat(price),
          stock: parseInt(stock, 10) || 0,
          description: description || undefined,
          tags,
          images,
        }),
      });

      setFeedback({ text: 'Product created.', type: 'success' });
      setIsModalOpen(false);
      setName('');
      setPrice('');
      setDescription('');
      setImageKey('');
      setTagsInput('');
      await loadData();
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Failed to create product', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (product: ProductResponse) => {
    if (!accessToken) return;
    const newStatus: ProductStatus =
      product.status === ProductStatus.ACTIVE ? ProductStatus.DRAFT : ProductStatus.ACTIVE;
    try {
      await apiClient(`/products/${product.id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status: newStatus }),
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: newStatus } : p))
      );
    } catch (err: any) {
      alert(err?.message || 'Failed to update product status');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm('Remove this product listing?')) return;
    if (!accessToken) return;
    try {
      await apiClient(`/products/${productId}`, {
        method: 'DELETE',
        token: accessToken,
      });
      setProducts((prev) => prev.filter((p) => p.id !== productId));
    } catch (err: any) {
      alert(err?.message || 'Failed to delete product');
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.categoryName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-bold text-ink tracking-tight">Products & stock</h1>
          <p className="text-[13px] text-ink-secondary mt-0.5">
            Manage store listings, pricing, and availability
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="h-9 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg text-[13px] inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          <span>New product</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-[13px] font-medium border ${
            feedback.type === 'success'
              ? 'bg-ok/10 text-ok border-ok/20'
              : 'bg-danger/10 text-danger border-danger/20'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-surface p-3.5 rounded-xl border border-edge flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search listings"
            className="w-full h-9 pl-9 pr-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
          />
        </div>
        <div className="font-mono text-[12px] text-ink-muted">
          {filteredProducts.length} / {products.length} products
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-edge overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-16 text-center text-ink-muted text-[13px]">
            <Package className="h-9 w-9 mx-auto mb-3 opacity-30" strokeWidth={1.5} />
            <p className="font-medium text-ink">No products found</p>
            <p className="text-[12px] text-ink-muted mt-1">
              {searchTerm ? 'Try adjusting your search query.' : 'Click "New product" to add your first item.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-canvas border-b border-edge text-ink-muted text-[12px] font-medium">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Price</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-edge">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-canvas/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-well border border-edge flex items-center justify-center overflow-hidden flex-shrink-0">
                          {product.images && product.images[0] ? (
                            <img
                              src={product.images[0].storageKey}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink line-clamp-1">{product.name}</p>
                          <p className="text-[11px] text-ink-muted font-mono">/{product.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary">
                      {product.categoryName || 'General'}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-medium text-ink tabular-nums">
                      ₹{Number(product.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-ink-secondary tabular-nums">
                      {product.availableQuantity ?? 0} in stock
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleToggleStatus(product)}
                        className={`px-2.5 py-0.5 rounded-md text-[11px] font-mono border transition-colors ${
                          product.status === ProductStatus.ACTIVE
                            ? 'bg-ok/10 text-ok border-ok/20 hover:bg-ok/20'
                            : 'bg-well text-ink-secondary border-edge hover:border-ink/30'
                        }`}
                        title="Click to toggle status"
                      >
                        {product.status}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => handleDeleteProduct(product.id)}
                        className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger/10 transition-colors"
                        title="Delete listing"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface rounded-2xl max-w-xl w-full p-6 border border-edge max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-edge">
              <h2 className="font-display text-[18px] font-bold text-ink">New product listing</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-ink-muted hover:text-ink rounded-lg"
                aria-label="Close"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 pt-4">
              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Product name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Wireless Noise-Cancelling Headphones"
                  className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Category *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    required
                    className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Price (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="1999.00"
                    className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Initial stock *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="50"
                    className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Product image</label>
                  <div className="flex items-center gap-2">
                    <label className="h-9 px-3 inline-flex items-center text-[12px] font-medium rounded-lg border border-edge bg-canvas hover:bg-well text-ink cursor-pointer whitespace-nowrap">
                      {uploadingImage ? 'Uploading...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={imageKey}
                      onChange={(e) => setImageKey(e.target.value)}
                      placeholder="or image URL"
                      className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                    />
                  </div>
                  {imageKey && (
                    <img
                      src={imageKey}
                      alt="Preview"
                      className="mt-2 h-16 w-16 object-cover rounded-lg border border-edge"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="audio, bluetooth, anc"
                  className="w-full h-9 px-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Key specs, materials, and what's in the box"
                  className="w-full p-3 text-[13px] bg-canvas rounded-lg border border-edge text-ink focus:outline-none focus:border-ink"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-edge">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 h-9 text-[13px] font-medium text-ink-secondary hover:bg-well rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 h-9 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium rounded-lg transition-colors"
                >
                  {submitting ? 'Saving...' : 'Publish listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
