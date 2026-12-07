import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Pencil } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { getCatalogItemById } from '../catalog/erpModules';
import {
  businessInfoSchema,
  COUNTRY_OPTIONS,
  LANGUAGE_OPTIONS,
  COMPANY_SIZE_OPTIONS,
  PRIMARY_INTEREST_OPTIONS,
} from '../schemas/onboarding.schema';
import { getOnboardingState, saveBusinessInfo } from '../utils/onboardingStorage';
import { OnboardingHeader } from '../components/OnboardingHeader';

export const BusinessInfoPage: React.FC = () => {
  const navigate = useNavigate();
  const onboarding = getOnboardingState();
  const selectedItems = onboarding.selectedModules
    .map(getCatalogItemById)
    .filter((item): item is NonNullable<typeof item> => !!item);

  const [formData, setFormData] = useState({
    firstName: onboarding.businessInfo?.firstName || '',
    lastName: onboarding.businessInfo?.lastName || '',
    companyName: onboarding.businessInfo?.companyName || '',
    businessEmail: onboarding.businessInfo?.businessEmail || '',
    phoneNumber: onboarding.businessInfo?.phoneNumber || '',
    country: onboarding.businessInfo?.country || 'United States',
    language: onboarding.businessInfo?.language || 'English',
    companySize: onboarding.businessInfo?.companySize || '11–50 employees',
    primaryInterest: onboarding.businessInfo?.primaryInterest || 'Use it in my company',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = businessInfoSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0]) fieldErrors[String(err.path[0])] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    saveBusinessInfo(result.data);
    navigate(ROUTES.ONBOARDING_READY);
  };

  const inputStyle = (hasErr?: string): React.CSSProperties => ({
    width: '100%',
    padding: '0.68rem 0.9rem',
    borderRadius: '10px',
    border: hasErr ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontSize: '0.92rem',
    outline: 'none',
  });

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.84rem',
    fontWeight: 600,
    color: '#334155',
    marginBottom: '0.35rem',
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f8fafc', color: '#0f172a' }}>
      <OnboardingHeader currentStep={2} />

      <div
        style={{
          maxWidth: '1080px',
          margin: '0 auto',
          padding: '2.5rem 1.5rem 4rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '2rem',
          alignItems: 'start',
        }}
      >
        {/* Left Summary Panel */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '1.5rem',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase' }}>
                Selected Stack
              </div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
                {selectedItems.length} Applications Selected
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.ONBOARDING_APPS)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid #bfdbfe',
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Pencil size={13} /> Change Apps Selection
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {selectedItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.75rem',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '10px',
                    backgroundColor: '#f8fafc',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      backgroundColor: '#eff6ff',
                      color: item.accentColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={17} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f172a' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{item.category}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Business Information Form */}
        <div
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            padding: '2rem',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
          }}
        >
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.35rem' }}>
            Get Started
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
            Tell us about your business to configure your personalized TarunaERP workspace.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>First Name *</label>
                <input
                  type="text"
                  placeholder="Jane"
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  style={inputStyle(errors.firstName)}
                />
                {errors.firstName && (
                  <span style={{ fontSize: '0.78rem', color: '#dc2626' }}>{errors.firstName}</span>
                )}
              </div>
              <div>
                <label style={labelStyle}>Last Name *</label>
                <input
                  type="text"
                  placeholder="Doe"
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  style={inputStyle(errors.lastName)}
                />
                {errors.lastName && (
                  <span style={{ fontSize: '0.78rem', color: '#dc2626' }}>{errors.lastName}</span>
                )}
              </div>
            </div>

            <div>
              <label style={labelStyle}>Company Name *</label>
              <input
                type="text"
                placeholder="Acme Global Enterprises"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                style={inputStyle(errors.companyName)}
              />
              {errors.companyName && (
                <span style={{ fontSize: '0.78rem', color: '#dc2626' }}>{errors.companyName}</span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Business Email *</label>
                <input
                  type="email"
                  placeholder="jane@acme.com"
                  value={formData.businessEmail}
                  onChange={(e) => setFormData({ ...formData, businessEmail: e.target.value })}
                  style={inputStyle(errors.businessEmail)}
                />
                {errors.businessEmail && (
                  <span style={{ fontSize: '0.78rem', color: '#dc2626' }}>{errors.businessEmail}</span>
                )}
              </div>
              <div>
                <label style={labelStyle}>Phone Number *</label>
                <input
                  type="tel"
                  placeholder="+1 555 0140"
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  style={inputStyle(errors.phoneNumber)}
                />
                {errors.phoneNumber && (
                  <span style={{ fontSize: '0.78rem', color: '#dc2626' }}>{errors.phoneNumber}</span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Country *</label>
                <select
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  style={inputStyle(errors.country)}
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Language *</label>
                <select
                  value={formData.language}
                  onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                  style={inputStyle(errors.language)}
                >
                  {LANGUAGE_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Company Size *</label>
                <select
                  value={formData.companySize}
                  onChange={(e) => setFormData({ ...formData, companySize: e.target.value })}
                  style={inputStyle(errors.companySize)}
                >
                  {COMPANY_SIZE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Primary Business Interest *</label>
                <select
                  value={formData.primaryInterest}
                  onChange={(e) => setFormData({ ...formData, primaryInterest: e.target.value })}
                  style={inputStyle(errors.primaryInterest)}
                >
                  {PRIMARY_INTEREST_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                marginTop: '0.75rem',
                paddingTop: '1rem',
                borderTop: '1px solid #e2e8f0',
              }}
            >
              <button
                type="button"
                onClick={() => navigate(ROUTES.ONBOARDING_APPS)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                <ArrowLeft size={16} /> Back
              </button>

              <button
                type="submit"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem 1.6rem',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  boxShadow: '0 6px 16px -4px rgba(37, 99, 235, 0.45)',
                }}
              >
                <span>Create My Workspace</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
