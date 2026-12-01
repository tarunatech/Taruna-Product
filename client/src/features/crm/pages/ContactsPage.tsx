import React, { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { DataTable, Column } from '@/components/widgets/DataTable';
import { useContacts } from '../hooks/useCrm';
import { Contact } from '../types/crm.types';
import { ContactModal } from '../components/ContactModal';
import { RequirePermission } from '@/components/common/RequirePermission';

export const ContactsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const {
    data: contactsData,
    isLoading,
    isError,
    error,
    createContact,
    isCreating,
    updateContact,
    isUpdating,
    deleteContact,
    isDeleting,
  } = useContacts({
    search: search || undefined,
    page,
    limit,
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);

  const handleOpenCreate = () => {
    setEditingContact(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (contact: Contact) => {
    setEditingContact(contact);
    setIsModalOpen(true);
  };

  const handleSaveContact = async (data: any) => {
    if (editingContact) {
      await updateContact({ id: editingContact.id, ...data });
    } else {
      await createContact(data);
    }
  };

  const handleDeleteContact = async () => {
    if (deletingContact) {
      await deleteContact(deletingContact.id);
      setDeletingContact(null);
    }
  };

  const columns: Column<Contact>[] = [
    {
      header: 'Name',
      render: (c) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontWeight: 600 }}>{c.name}</span>
          {c.isPrimary && <Badge variant="primary">Primary</Badge>}
        </div>
      ),
    },
    {
      header: 'Role / Department',
      render: (c) => (
        <div>
          <div>{c.roleTitle || 'Representative'}</div>
          {c.department && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.department}</div>}
        </div>
      ),
    },
    {
      header: 'Contact Details',
      render: (c) => (
        <div>
          <div>{c.email || '-'}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.phone || '-'}</div>
        </div>
      ),
    },
    {
      header: 'Account / Customer ID',
      render: (c) => <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{c.customerId}</span>,
      width: '180px',
    },
    {
      header: 'Actions',
      render: (c) => (
        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
          <RequirePermission permission="crm.contacts.update">
            <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(c)}>
              Edit
            </Button>
          </RequirePermission>

          <RequirePermission permission="crm.contacts.delete">
            <Button variant="ghost" size="sm" style={{ color: 'var(--danger)' }} onClick={() => setDeletingContact(c)}>
              Delete
            </Button>
          </RequirePermission>
        </div>
      ),
      width: '150px',
    },
  ];

  const contacts = contactsData?.items || [];
  const pagination = contactsData?.pagination;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Client Contacts Directory</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
            Corporate client roster, key decision makers, and stakeholder communications
          </p>
        </div>

        <RequirePermission permission="crm.contacts.create">
          <Button variant="primary" onClick={handleOpenCreate}>
            + Add Contact
          </Button>
        </RequirePermission>
      </div>

      <Card>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <Input
            placeholder="Search contacts by name, role, email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          {search && (
            <Button variant="secondary" onClick={() => setSearch('')}>
              Clear
            </Button>
          )}
        </div>
      </Card>

      {isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center' }}>
          <p style={{ color: 'var(--danger)' }}>
            {(error as any)?.message || 'Failed to load contacts from the server.'}
          </p>
        </Card>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={contacts}
            isLoading={isLoading}
            emptyMessage="No contacts found in the directory."
          />

          {pagination && pagination.totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total contacts)
              </span>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ContactModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveContact}
        contact={editingContact}
        isLoading={isCreating || isUpdating}
      />

      {deletingContact && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-lg)',
              padding: '1.5rem',
              maxWidth: '450px',
              width: '100%',
              border: '1px solid var(--border-color)',
            }}
          >
            <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--danger)' }}>Delete Contact</h3>
            <p style={{ marginTop: '0.75rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Are you sure you want to permanently remove <strong>{deletingContact.name}</strong> from contacts?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
              <Button variant="ghost" onClick={() => setDeletingContact(null)} disabled={isDeleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDeleteContact} isLoading={isDeleting}>
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
