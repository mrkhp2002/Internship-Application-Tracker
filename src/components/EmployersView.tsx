import { useMemo, useState } from 'react';
import type {
  ApplicationRecord,
  ContactRecord,
  EmployerRecord,
} from '../types/cadence';
import {
  createContactSchema,
  createEmployerSchema,
  type CreateContactInput,
  type CreateEmployerInput,
} from '../lib/validators/application';
import { EDITORIAL_OFFICE_HUB_URL, safeExternalUrl } from '../lib/ui-helpers';
import { EditorialImage } from './EditorialImage';

interface EmployersViewProps {
  employers: EmployerRecord[];
  contacts: ContactRecord[];
  applications: ApplicationRecord[];
  onAddEmployer: (input: CreateEmployerInput) => Promise<void> | void;
  onAddContact: (input: CreateContactInput) => Promise<void> | void;
  onDeleteContact: (contactId: string) => Promise<void> | void;
  onQuickAddForCompany: (employer: EmployerRecord) => void;
}

export function EmployersView({
  employers,
  contacts,
  applications,
  onAddEmployer,
  onAddContact,
  onDeleteContact,
  onQuickAddForCompany,
}: EmployersViewProps) {
  const [search, setSearch] = useState('');
  const [expandedEmployerId, setExpandedEmployerId] = useState<string | null>(null);
  const [showAddEmployer, setShowAddEmployer] = useState(false);
  const [empForm, setEmpForm] = useState({
    name: '',
    scaleCategory: 'Global Enterprise',
    techFocus: '',
    targetDecisionMakers: '',
    outreachChannels: 'University Portal, LinkedIn Direct',
    websiteUrl: '',
  });
  const [empError, setEmpError] = useState<string | null>(null);

  const [contactForm, setContactForm] = useState({
    fullName: '',
    roleTitle: '',
    email: '',
    linkedinUrl: '',
    notes: '',
  });
  const [contactError, setContactError] = useState<string | null>(null);

  const filteredEmployers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employers;
    return employers.filter((e) =>
      [e.name, e.scaleCategory, e.techFocus, e.targetDecisionMakers, e.outreachChannels]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [employers, search]);

  const handleCreateEmployer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError(null);
    const parsed = createEmployerSchema.safeParse(empForm);
    if (!parsed.success) {
      setEmpError(parsed.error.issues[0]?.message || 'Please complete all required employer fields.');
      return;
    }
    await onAddEmployer(parsed.data);
    setEmpForm({
      name: '',
      scaleCategory: 'Global Enterprise',
      techFocus: '',
      targetDecisionMakers: '',
      outreachChannels: 'University Portal, LinkedIn Direct',
      websiteUrl: '',
    });
    setShowAddEmployer(false);
  };

  const handleCreateContact = async (e: React.FormEvent, employerId: string) => {
    e.preventDefault();
    setContactError(null);
    const parsed = createContactSchema.safeParse({
      employerId,
      ...contactForm,
    });
    if (!parsed.success) {
      setContactError(parsed.error.issues[0]?.message || 'Please check contact fields.');
      return;
    }
    await onAddContact(parsed.data);
    setContactForm({ fullName: '', roleTitle: '', email: '', linkedinUrl: '', notes: '' });
  };

  return (
    <div className="flex flex-col gap-8 animate-ed-enter">
      {/* Editorial Hero Banner matching Target Employers — Editorial Grid */}
      <section className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-8 p-7 flex flex-col justify-center gap-3">
          <span className="font-mono text-[11px] uppercase text-ed-terracotta font-semibold tracking-wider">
            {employers.length} Target Engineering Organizations &middot; {contacts.length} Contacts Linked
          </span>
          <h1 className="font-serif text-[30px] leading-tight font-bold text-ed-ink dark:text-ed-dark-ink">
            Where Your Outreach Lands
          </h1>
          <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted max-w-2xl">
            Direct university relations, employer branding, and engineering leadership channels across Sri Lankan R&amp;D hubs and global enterprises.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Filter ${employers.length} employers or tech stack...`}
              className="rounded-full border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-4 py-1.5 text-[13px] text-ed-ink dark:text-ed-dark-ink w-64 focus:outline-none focus:border-ed-forest"
            />
            <button
              type="button"
              onClick={() => setShowAddEmployer((v) => !v)}
              className="px-4 py-2 rounded-full bg-ed-forest text-ed-on-forest hover:bg-ed-forest-hover text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {showAddEmployer ? 'Cancel' : 'Add Company'}
            </button>
          </div>
        </div>
        <div className="md:col-span-4 min-h-[190px] bg-ed-linen dark:bg-ed-dark-linen">
          <EditorialImage
            src={EDITORIAL_OFFICE_HUB_URL}
            alt="Modern R&D hub"
            fallbackLabel="Employer Network"
            fallbackIcon="domain"
          />
        </div>
      </section>

      {/* Add Employer Form */}
      {showAddEmployer && (
        <form
          onSubmit={handleCreateEmployer}
          className="rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-6 space-y-4"
        >
          <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
            Register New Target Employer
          </h2>
          {empError && (
            <div className="p-3 rounded-lg bg-ed-crimson-soft text-ed-on-crimson text-xs font-medium">
              {empError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="flex flex-col gap-1">
              <span className="font-mono uppercase text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Company Name *
              </span>
              <input
                required
                value={empForm.name}
                onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                placeholder="e.g., Surge Global"
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono uppercase text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Scale Category *
              </span>
              <input
                required
                value={empForm.scaleCategory}
                onChange={(e) => setEmpForm({ ...empForm, scaleCategory: e.target.value })}
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1 md:col-span-2">
              <span className="font-mono uppercase text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Core Tech Focus *
              </span>
              <input
                required
                value={empForm.techFocus}
                onChange={(e) => setEmpForm({ ...empForm, techFocus: e.target.value })}
                placeholder="e.g., Distributed Systems, TypeScript, Applied AI"
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono uppercase text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Target Decision Makers *
              </span>
              <input
                required
                value={empForm.targetDecisionMakers}
                onChange={(e) =>
                  setEmpForm({ ...empForm, targetDecisionMakers: e.target.value })
                }
                placeholder="Engineering Leads, Campus Recruiting"
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono uppercase text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
                Careers Website URL
              </span>
              <input
                value={empForm.websiteUrl}
                onChange={(e) => setEmpForm({ ...empForm, websiteUrl: e.target.value })}
                placeholder="https://company.com/careers"
                className="rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground px-3 py-2 text-sm"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-ed-forest text-ed-on-forest text-[13px] font-semibold hover:bg-ed-forest-hover cursor-pointer"
            >
              Save Employer
            </button>
          </div>
        </form>
      )}

      {/* 3-Column Editorial Employer Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
        {filteredEmployers.map((emp) => {
          const empContacts = contacts.filter((c) => c.employerId === emp.id);
          const empApps = applications.filter(
            (a) =>
              a.employerId === emp.id ||
              a.companyName.toLowerCase() === emp.name.toLowerCase()
          );
          const isExpanded = expandedEmployerId === emp.id;
          const primaryEmail =
            empContacts[0]?.email ||
            emp.websiteUrl.replace(/^https?:\/\//, '') ||
            'No contact yet';
          const safeHref = safeExternalUrl(emp.websiteUrl);

          return (
            <article
              key={emp.id}
              className="bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border hover:border-ed-forest dark:hover:border-ed-dark-forest rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-ed-terracotta uppercase font-semibold truncate">
                    {emp.scaleCategory}
                  </span>
                  <span className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted tabular-nums shrink-0">
                    {empApps.length} apps
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-[20px] font-bold text-ed-ink dark:text-ed-dark-ink">
                    {emp.name}
                  </h2>
                  {safeHref && (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${emp.name} careers`}
                      className="text-ed-ink-muted hover:text-ed-forest dark:hover:text-ed-dark-on-mint"
                    >
                      <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    </a>
                  )}
                </div>

                <p className="text-[13px] text-ed-ink-muted dark:text-ed-dark-ink-muted leading-relaxed">
                  {emp.techFocus}
                </p>

                <p className="text-[12px] text-ed-ink-muted dark:text-ed-dark-ink-muted pt-1">
                  <strong className="text-ed-ink dark:text-ed-dark-ink">Reach:</strong>{' '}
                  {emp.targetDecisionMakers}
                </p>
              </div>

              <div className="pt-3 border-t border-ed-border dark:border-ed-dark-border flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] text-ed-forest dark:text-ed-dark-on-mint truncate">
                    {primaryEmail}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedEmployerId(isExpanded ? null : emp.id)}
                      className="text-xs font-semibold text-ed-ink-muted dark:text-ed-dark-ink-muted hover:text-ed-forest cursor-pointer"
                    >
                      {isExpanded ? 'Hide CRM' : `CRM (${empContacts.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddForCompany(emp)}
                      className="px-2.5 py-1 rounded-full bg-ed-linen dark:bg-ed-dark-linen border border-ed-border dark:border-ed-dark-border text-[11px] font-semibold text-ed-ink dark:text-ed-dark-ink hover:border-ed-forest cursor-pointer"
                    >
                      + Role
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-ed-border dark:border-ed-dark-border space-y-3">
                    {empContacts.length > 0 ? (
                      <div className="space-y-2">
                        {empContacts.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg bg-ed-linen dark:bg-ed-dark-linen p-2.5 flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-ed-ink dark:text-ed-dark-ink">
                                {c.fullName}
                              </div>
                              <div className="text-ed-ink-muted dark:text-ed-dark-ink-muted">
                                {c.roleTitle}
                              </div>
                              {c.email && (
                                <div className="font-mono text-[11px] text-ed-forest dark:text-ed-dark-on-mint mt-0.5 truncate">
                                  {c.email}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => void onDeleteContact(c.id)}
                              className="text-ed-ink-muted hover:text-ed-crimson cursor-pointer"
                              title="Remove contact"
                            >
                              <span className="material-symbols-outlined text-[15px]">delete</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
                        No contacts saved for {emp.name} yet.
                      </div>
                    )}

                    <form
                      onSubmit={(e) => void handleCreateContact(e, emp.id)}
                      className="space-y-2 pt-1"
                    >
                      {contactError && (
                        <div className="text-[11px] text-ed-crimson">{contactError}</div>
                      )}
                      <input
                        required
                        placeholder="Contact Full Name *"
                        value={contactForm.fullName}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, fullName: e.target.value })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-xs"
                      />
                      <input
                        required
                        placeholder="Role Title *"
                        value={contactForm.roleTitle}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, roleTitle: e.target.value })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-xs"
                      />
                      <input
                        type="email"
                        placeholder="Email Address"
                        value={contactForm.email}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, email: e.target.value })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-ed-border dark:border-ed-dark-border bg-ed-ground dark:bg-ed-dark-ground text-xs"
                      />
                      <button
                        type="submit"
                        className="w-full py-1.5 rounded-full bg-ed-forest text-ed-on-forest text-xs font-semibold hover:bg-ed-forest-hover cursor-pointer"
                      >
                        Save Contact
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
