import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { FeatureCard } from '../components/FeatureCard';
import { FeatureForm } from '../components/FeatureForm';
import { useFeatures } from '../hooks/useFeature';
import { CreateFeatureInput, FeatureItem } from '../types/featureTypes';

export const FeatureListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FeatureItem | null>(null);

  const { data, isLoading, createFeature, updateFeature, deleteFeature, isCreating, isUpdating } = useFeatures();

  const handleOpenCreate = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: FeatureItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleSubmit = async (formData: CreateFeatureInput) => {
    if (editingItem) {
      await updateFeature({ id: editingItem.id, ...formData });
    } else {
      await createFeature(formData);
    }
    setIsModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this feature item?')) {
      await deleteFeature(id);
    }
  };

  const items = data?.items || [];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '2rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Feature Module</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Enterprise boilerplate feature template demonstrating full CRUD
          </p>
        </div>
        <Button onClick={handleOpenCreate}>+ New Item</Button>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
          Loading features...
        </div>
      ) : items.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '4rem 2rem',
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: 'var(--radius-lg)',
            border: '1px dashed var(--border-light)',
          }}
        >
          <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>No Items Yet</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Get started by creating your first enterprise feature item.
          </p>
          <Button onClick={handleOpenCreate}>Create First Item</Button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: '1.5rem',
          }}
        >
          {items.map((item) => (
            <FeatureCard
              key={item.id}
              item={item}
              onEdit={handleOpenEdit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Feature Item' : 'Create Feature Item'}
      >
        <FeatureForm
          initialData={editingItem}
          onSubmit={handleSubmit}
          isLoading={isCreating || isUpdating}
        />
      </Modal>
    </div>
  );
};
