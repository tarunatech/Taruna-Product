import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Circle, Eye, EyeOff, Pencil } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { evaluatePasswordRequirements } from '@/features/auth/schemas/authSchema';
import { useOrganizations } from '@/features/platform/hooks/useOrganizations';
import { FeedbackAlert } from '@/components/ui/FeedbackAlert';
import { extractApiError } from '@/utils/apiError';
import type { ApiFieldError } from '@/types/common';
import {
  CORE_PLATFORM_MODULE_IDS,
  getCatalogItemById,
  hasAtLeastOneProductModule,
  resolveCountryOrgDefaults,
  toBackendEntitlementPairs,
} from '../catalog/erpModules';
import {
  buildOnboardingBusinessSchema,
  COUNTRY_OPTIONS,
  LANGUAGE_OPTIONS,
  COMPANY_SIZE_OPTIONS,
  PRIMARY_INTEREST_OPTIONS,
} from '../schemas/onboarding.schema';
import {
  clearOnboardingState,
  getOnboardingState,
  promoteGuestOnboardingToUser,
  saveBusinessInfo,
} from '../utils/onboardingStorage';
import { OnboardingHeader } from '../components/OnboardingHeader';

export const BusinessInfoPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, register, login } = useAuth();
  const { createOrganization } = useOrganizations();
  const onboarding = getOnboardingState(user?.id);
  const selectedItems = onboarding.selectedModules
    .map(getCatalogItemById)
    .filter((item): item is NonNullable<typeof item> => !!item);

  const [formData, setFormData] = useState({
    firstName: onboarding.businessInfo?.firstName || user?.firstName || '',
    lastName: onboarding.businessInfo?.lastName || user?.lastName || '',
    companyName: onboarding.businessInfo?.companyName || '',
    businessEmail: onboarding.businessInfo?.businessEmail || user?.email || '',
    phoneNumber: onboarding.businessInfo?.phoneNumber || '',
    country: onboarding.businessInfo?.country || 'United States',
    language: onboarding.businessInfo?.language || 'English',
    companySize: onboarding.businessInfo?.companySize || '11–50 employees',
    primaryInterest: onboarding.businessInfo?.primaryInterest || 'Use it in my company',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formAlert, setFormAlert] = useState<{ message: string; details?: ApiFieldError[] } | null>(null);
  const [authPartialNotice, setAuthPartialNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFormData((prev) => ({
      ...prev,
      firstName: prev.firstName || user.firstName || '',
      lastName: prev.lastName || user.lastName || '',
      businessEmail: prev.businessEmail || user.email || '',
    }));
  }, [user]);

  const passwordChecks = evaluatePasswordRequirements(formData.password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    setErrors({});
    setFormAlert(null);

    if (!hasAtLeastOneProductModule(onboarding.selectedModules)) {
      setFormAlert({
        message: 'Please select at least one business or web module before creating your workspace.',
      });
      return;
    }

    const schema = buildOnboardingBusinessSchema(!isAuthenticated);
    const result = schema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach((err) => {
        if (err.path[0] && !fieldErrors[String(err.path[0])]) {
          fieldErrors[String(err.path[0])] = err.message;
        }
      });
      setErrors(fieldErrors);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    let activeUserId = user?.id ?? null;
    let authenticatedInThisSubmit = false;
    const { password: _omittedPassword, ...businessProfile } = result.data;

    try {
      if (!isAuthenticated) {
        await register({
          firstName: result.data.firstName,
          lastName: result.data.lastName,
          email: result.data.businessEmail,
          password: result.data.password || '',
        });

        const authData = await login({
          email: result.data.businessEmail,
          password: result.data.password || '',
        });

        authenticatedInThisSubmit = true;
        activeUserId = authData.user?.id ?? null;
        if (activeUserId) {
          promoteGuestOnboardingToUser(activeUserId);
          saveBusinessInfo(businessProfile, null, activeUserId);
        }
      } else if (activeUserId) {
        saveBusinessInfo(businessProfile, null, activeUserId);
      }

      const { currency, timezone } = resolveCountryOrgDefaults(result.data.country);
      const selectedPairs = toBackendEntitlementPairs(onboarding.selectedModules);

      const createdOrg = await createOrganization({
        name: result.data.companyName,
        currency,
        timezone,
        selectedModules: selectedPairs,
      });

      const corePlatformIds = onboarding.selectedModules.filter((id) =>
        CORE_PLATFORM_MODULE_IDS.includes(id)
      );
      clearOnboardingState(activeUserId);
      setAuthPartialNotice(null);
      await queryClient.invalidateQueries({ queryKey: ['me', 'entitlements'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'permissions'] });
      navigate(ROUTES.ONBOARDING_READY, {
        replace: true,
        state: {
          createdOrgName: createdOrg.name,
          corePlatformIds,
        },
      });
    } catch (err: unknown) {
      const parsed = extractApiError(
        err,
        'Unable to finish setting up your workspace. Please review your details and try again.'
      );
      if (authenticatedInThisSubmit || isAuthenticated) {
        setAuthPartialNotice(
          `Your account (${user?.email || result.data.businessEmail}) is signed in. Only workspace creation remains—review your organization details and click "Create My Workspace" to retry without registering again.`
        );
      }
      setFormAlert({ message: parsed.message, details: parsed.details });
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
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
            Tell us about your business to configure your personalized TarunaERP organization.
          </p>

          {authPartialNotice && (
            <div style={{ marginBottom: '1rem' }}>
              <FeedbackAlert
                variant="info"
                title="Account Signed In"
                message={authPartialNotice}
              />
            </div>
          )}

          {formAlert && (
            <div style={{ marginBottom: '1rem' }}>
              <FeedbackAlert
                variant="error"
                message={formAlert.message}
                details={formAlert.details}
              />
            </div>
          )}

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

            {!isAuthenticated && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ ...labelStyle, marginBottom: 0 }}>Account Password *</label>
                  <Link
                    to={ROUTES.LOGIN}
                    style={{ fontSize: '0.78rem', fontWeight: 600, color: '#2563eb' }}
                  >
                    Already have an account? Sign in
                  </Link>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a strong password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    style={{ ...inputStyle(errors.password), paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '0.75rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'none',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && (
                  <span style={{ fontSize: '0.78rem', color: '#dc2626', display: 'block', marginTop: '0.25rem' }}>
                    {errors.password}
                  </span>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem 0.9rem', marginTop: '0.5rem' }}>
                  {[
                    { met: passwordChecks.hasMinLength, label: '8+ chars' },
                    { met: passwordChecks.hasUppercase, label: 'Uppercase' },
                    { met: passwordChecks.hasLowercase, label: 'Lowercase' },
                    { met: passwordChecks.hasNumber, label: 'Number' },
                    { met: passwordChecks.hasSpecialChar, label: 'Special char' },
                  ].map((rule) => (
                    <span
                      key={rule.label}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.73rem',
                        color: rule.met ? '#16a34a' : '#64748b',
                        fontWeight: rule.met ? 600 : 400,
                      }}
                    >
                      {rule.met ? <Check size={12} /> : <Circle size={10} />}
                      {rule.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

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
                disabled={isSubmitting}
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
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                }}
              >
                <ArrowLeft size={16} /> Back
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.8rem 1.6rem',
                  borderRadius: '10px',
                  border: 'none',
                  backgroundColor: isSubmitting ? '#93c5fd' : '#2563eb',
                  color: '#ffffff',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  boxShadow: '0 6px 16px -4px rgba(37, 99, 235, 0.45)',
                }}
              >
                <span>{isSubmitting ? 'Creating Workspace...' : 'Create My Workspace'}</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
