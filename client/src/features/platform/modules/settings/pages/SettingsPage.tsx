import React, { useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { RequirePermission } from '@/components/common/RequirePermission';
import { useSettings } from '../../../hooks/useSettings';
import { settingFormSchema } from '../../../schemas/platform.schema';

export const SettingsPage: React.FC = () => {
  const [moduleFilter, setModuleFilter] = useState('');
  const { settings, isLoading, isError, error, saveSetting, isSaving } = useSettings(
    moduleFilter || undefined
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    module: 'system',
    key: '',
    rawValue: '',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const parseSettingValue = (raw: string): unknown => {
    const trimmed = raw.trim();
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed === 'null') return null;
    if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"'))
    ) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return raw;
      }
    }
    return raw;
  };

  const openEditModal = (key: string, value: unknown) => {
    setFormData({
      module: moduleFilter || 'system',
      key,
      rawValue: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openCreateModal = () => {
    setFormData({
      module: moduleFilter || 'system',
      key: '',
      rawValue: '',
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    setSuccessMsg(null);

    const result = settingFormSchema.safeParse(formData);
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) errs[err.path[0] as string] = err.message;
      });
      setFormErrors(errs);
      return;
    }

    try {
      const parsedValue = parseSettingValue(result.data.rawValue);
      await saveSetting({
        module: result.data.module,
        key: result.data.key,
        value: parsedValue,
      });
      setSuccessMsg(`Setting "${result.data.key}" saved.`);
      setIsModalOpen(false);
    } catch (err: any) {
      setFormErrors({
        form: err.response?.data?.message || err.message || 'Failed to save setting',
      });
    }
  };

  const entries = Object.entries(settings);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Organization Settings
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginTop: '0.2rem' }}>
            Manage module-scoped JSON configuration values for your active workspace.
          </p>
        </div>

        <RequirePermission permission="platform.settings.update">
          <Button onClick={openCreateModal}>
            <Plus size={16} /> Add / Set Key
          </Button>
        </RequirePermission>
      </div>

      {successMsg && (
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: 'var(--success-light)',
            color: 'var(--success)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.88rem',
          }}
        >
          {successMsg}
        </div>
      )}

      <Card style={{ padding: '0.9rem 1.1rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Filter by Module:
          </label>
          <input
            type="text"
            placeholder="All modules (or type: system, sales, crm)"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            style={{
              padding: '0.5rem 0.85rem',
              backgroundColor: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.86rem',
              minWidth: '260px',
              outline: 'none',
            }}
          />
          {moduleFilter && (
            <Button variant="ghost" size="sm" onClick={() => setModuleFilter('')}>
              Clear
            </Button>
          )}
        </div>
      </Card>

      {isLoading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading organization settings...
        </div>
      ) : isError ? (
        <Card style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>
          Failed to load settings: {(error as any)?.response?.data?.message || (error as Error)?.message}
        </Card>
      ) : entries.length === 0 ? (
        <Card style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No settings configured{moduleFilter ? ` for module "${moduleFilter}"` : ''} yet.
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}>Key</th>
                <th style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}>Value (JSON)</th>
                <th style={{ padding: '0.85rem 1rem', width: '110px' }} />
              </tr>
            </thead>
            <tbody>
              {entries.map(([key, value]) => (
                <tr key={key} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.85rem 1rem', fontWeight: 600, fontFamily: 'monospace' }}>
                    {key}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {typeof value === 'object' && value !== null
                      ? JSON.stringify(value)
                      : String(value)}
                  </td>
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                    <RequirePermission permission="platform.settings.update">
                      <Button variant="outline" size="sm" onClick={() => openEditModal(key, value)}>
                        Edit
                      </Button>
                    </RequirePermission>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Update Organization Setting">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {formErrors.form && (
            <div
              style={{
                padding: '0.75rem',
                backgroundColor: 'var(--danger-light)',
                color: 'var(--danger)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.85rem',
              }}
            >
              {formErrors.form}
            </div>
          )}

          <Input
            label="Module *"
            placeholder="system"
            value={formData.module}
            onChange={(e) => setFormData({ ...formData, module: e.target.value })}
            error={formErrors.module}
            required
          />

          <Input
            label="Setting Key *"
            placeholder="e.g. default_tax_rate"
            value={formData.key}
            onChange={(e) => setFormData({ ...formData, key: e.target.value })}
            error={formErrors.key}
            required
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-secondary)' }}>
              Value (String, Number, Boolean, or JSON) *
            </label>
            <textarea
              rows={4}
              placeholder='e.g. 18 or "USD" or {"enabled": true}'
              value={formData.rawValue}
              onChange={(e) => setFormData({ ...formData, rawValue: e.target.value })}
              style={{
                padding: '0.65rem 0.9rem',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: formErrors.rawValue ? '1px solid var(--danger)' : '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.9rem',
                fontFamily: 'monospace',
                outline: 'none',
                width: '100%',
              }}
              required
            />
            {formErrors.rawValue && (
              <span style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{formErrors.rawValue}</span>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.25rem' }}>
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSaving}>
              <Save size={14} /> Save Setting
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
