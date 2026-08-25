import React, { useState } from 'react';
import { SeoHead } from '../components/SeoHead';
import { Mail, Phone, MapPin, Send, CheckCircle2 } from 'lucide-react';

export const ContactPage: React.FC = () => {
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    phone: '',
    message: '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Marketing contact inquiry submission simulation
    setSubmitted(true);
  };

  return (
    <>
      <SeoHead
        title="Contact Sales & Support — TarunaERP"
        description="Get in touch with the TarunaERP team for product demos, custom enterprise pricing, or partnership inquiries."
      />

      {/* Hero */}
      <section className="pub-section" style={{ paddingTop: '5rem', paddingBottom: '3.5rem', textAlign: 'center' }}>
        <div className="pub-container" style={{ maxWidth: '840px' }}>
          <div className="pub-badge-pill primary" style={{ marginBottom: '1rem' }}>
            Get in Touch
          </div>
          <h1 className="pub-heading-1" style={{ marginBottom: '1.25rem' }}>
            We'd Love to Help Connect Your Business Operations
          </h1>
          <p className="pub-lead-text">
            Speak with an enterprise specialist, schedule a live guided walkthrough, or discuss custom deployment requirements.
          </p>
        </div>
      </section>

      {/* Form & Info Section */}
      <section className="pub-section pub-section-alt" style={{ paddingTop: '4rem', paddingBottom: '5rem' }}>
        <div className="pub-container">
          <div className="pub-grid-2" style={{ gap: '3.5rem', alignItems: 'start' }}>
            {/* Left Contact Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div>
                <h2 className="pub-heading-2" style={{ marginBottom: '1rem' }}>
                  Reach Out Directly
                </h2>
                <p style={{ color: 'var(--pub-text-muted)', lineHeight: 1.6 }}>
                  Our solution architects are available Monday through Saturday to assist you with system evaluation and enterprise migration planning.
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--pub-primary-light)',
                      color: 'var(--pub-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Mail size={20} />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--pub-text)' }}>Email Us</h4>
                    <p style={{ fontSize: '0.9rem', color: 'var(--pub-text-muted)' }}>sales@tarunaerp.com</p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--pub-text-light)' }}>support@tarunaerp.com</p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--pub-primary-light)',
                      color: 'var(--pub-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Phone size={20} />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--pub-text)' }}>Phone & WhatsApp</h4>
                    <p style={{ fontSize: '0.9rem', color: 'var(--pub-text-muted)' }}>+91 (0) 22 4589 7700</p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--pub-text-light)' }}>Mon–Sat, 9:00 AM – 7:00 PM IST</p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--pub-primary-light)',
                      color: 'var(--pub-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <MapPin size={20} />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--pub-text)' }}>Headquarters</h4>
                    <p style={{ fontSize: '0.9rem', color: 'var(--pub-text-muted)' }}>
                      Taruna Business Park, Tower B, Sector 62, Noida, Uttar Pradesh 201309, India
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Contact Form */}
            <div className="pub-card" style={{ padding: '2.5rem' }}>
              {submitted ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '50%',
                      backgroundColor: '#f0fdf4',
                      color: '#16a34a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 1.25rem auto',
                    }}
                  >
                    <CheckCircle2 size={32} />
                  </div>
                  <h3 className="pub-heading-3" style={{ marginBottom: '0.5rem' }}>
                    Inquiry Received!
                  </h3>
                  <p style={{ color: 'var(--pub-text-muted)', fontSize: '0.925rem', lineHeight: 1.6 }}>
                    Thank you for reaching out. An enterprise advisor will review your requirements and respond within 2 business hours.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  <h3 className="pub-heading-3" style={{ marginBottom: '0.25rem' }}>
                    Send Us a Message
                  </h3>
                  <p style={{ fontSize: '0.85rem', color: 'var(--pub-text-muted)', marginBottom: '0.5rem' }}>
                    Fill in your details and we will connect with a tailored product demo.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-text)', marginBottom: '0.35rem' }}>
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Aditi Sharma"
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: '1px solid var(--pub-border)',
                          fontSize: '0.9rem',
                          outline: 'none',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-text)', marginBottom: '0.35rem' }}>
                        Work Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="aditi@company.com"
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: '1px solid var(--pub-border)',
                          fontSize: '0.9rem',
                          outline: 'none',
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-text)', marginBottom: '0.35rem' }}>
                        Company Name
                      </label>
                      <input
                        type="text"
                        value={formData.company}
                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                        placeholder="Apex Enterprises Ltd"
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: '1px solid var(--pub-border)',
                          fontSize: '0.9rem',
                          outline: 'none',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-text)', marginBottom: '0.35rem' }}>
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        style={{
                          width: '100%',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '8px',
                          border: '1px solid var(--pub-border)',
                          fontSize: '0.9rem',
                          outline: 'none',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: 'var(--pub-text)', marginBottom: '0.35rem' }}>
                      How Can We Help? *
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Tell us about your business processes, team size, or specific ERP requirements..."
                      style={{
                        width: '100%',
                        padding: '0.65rem 0.85rem',
                        borderRadius: '8px',
                        border: '1px solid var(--pub-border)',
                        fontSize: '0.9rem',
                        outline: 'none',
                        resize: 'vertical',
                      }}
                    />
                  </div>

                  <button type="submit" className="pub-btn pub-btn-primary pub-btn-lg" style={{ marginTop: '0.5rem' }}>
                    <span>Send Message</span>
                    <Send size={16} />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
