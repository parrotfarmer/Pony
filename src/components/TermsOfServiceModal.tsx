import React, { useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { X, ScrollText, ExternalLink, Calendar, FileText } from 'lucide-react';

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPrivacyPolicy?: () => void;
}

export const TermsOfServiceModal: React.FC<TermsOfServiceModalProps> = ({
  isOpen,
  onClose,
  onOpenPrivacyPolicy,
}) => {
  const { theme } = useSettings();
  const [activeSection, setActiveSection] = useState<string | null>(null);

  if (!isOpen) return null;

  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;

  const sections = [
    { id: 'tos-overview', label: '1. Overview' },
    { id: 'tos-age', label: '2. Age (13+)' },
    { id: 'tos-accounts', label: '3. Accounts & Tokens' },
    { id: 'tos-profiles', label: '4. Profiles & Media' },
    { id: 'tos-conduct', label: '5. Conduct' },
    { id: 'tos-moderation', label: '6. Moderation' },
    { id: 'tos-virtual', label: '7. Virtual Items' },
    { id: 'tos-disclaimers', label: '8. Disclaimers' },
    { id: 'tos-changes', label: '9. Changes' },
    { id: 'tos-contact', label: '10. Contact' },
  ];

  const scrollTo = (id: string) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl border overflow-hidden"
        style={{
          backgroundColor: theme.bgColor,
          borderColor: effectiveBorderColor,
          color: theme.textColor,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b shrink-0"
          style={{ borderColor: effectiveBorderColor }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border shadow-inner"
              style={{
                backgroundColor: theme.bgColor,
                borderColor: effectiveBorderColor,
                color: theme.buttonColor,
              }}
            >
              <ScrollText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Terms of Service</h2>
              <div className="flex items-center gap-2 text-xs opacity-75">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Effective: December 4, 2026
                </span>
                <span>·</span>
                <span>Pony Network</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl border hover:opacity-80 transition-all cursor-pointer"
            style={{
              backgroundColor: theme.bgColor,
              borderColor: effectiveBorderColor,
              color: theme.textColor,
            }}
            aria-label="Close Terms of Service"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick-Jump Section Navigation */}
        <div
          className="flex items-center gap-1.5 px-4 py-2 border-b overflow-x-auto text-xs shrink-0 scrollbar-none"
          style={{ borderColor: effectiveBorderColor, backgroundColor: `${theme.bgColor}dd` }}
        >
          <span className="text-[11px] font-semibold opacity-60 uppercase tracking-wider shrink-0 mr-1">
            Jump to:
          </span>
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollTo(sec.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                activeSection === sec.id ? 'opacity-100 font-bold' : 'opacity-75 hover:opacity-100'
              }`}
              style={{
                backgroundColor: activeSection === sec.id ? theme.buttonColor : theme.bgColor,
                color: activeSection === sec.id ? theme.buttonTextColor : theme.textColor,
                borderColor: effectiveBorderColor,
              }}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* Scrollable Terms Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-8 text-sm leading-relaxed pr-3 sm:pr-6">
          {/* Top Banner */}
          <div
            className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            style={{
              borderColor: effectiveBorderColor,
              backgroundColor: `${theme.buttonColor}15`,
            }}
          >
            <div className="space-y-0.5">
              <p className="font-semibold text-sm">Terms of Service</p>
              <p className="opacity-80">
                Effective Date: December 4, 2026 · Companion Toolset &amp; Independent Fan Project
              </p>
              <p className="opacity-80">
                Official Community Privacy Policy:{' '}
                <a
                  href="https://parrotfarmer.github.io/Pony/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:opacity-100"
                >
                  https://parrotfarmer.github.io/Pony/
                </a>
                {onOpenPrivacyPolicy && (
                  <>
                    {' '}
                    (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPrivacyPolicy();
                      }}
                      className="underline font-medium hover:opacity-100 cursor-pointer"
                    >
                      Open Privacy Policy
                    </button>
                    )
                  </>
                )}
              </p>
            </div>
            <a
              href="https://github.com/parrotfarmer/Pony/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium border text-xs transition-opacity hover:opacity-80 shrink-0 cursor-pointer"
              style={{
                backgroundColor: theme.buttonColor,
                color: theme.buttonTextColor,
                borderColor: effectiveBorderColor,
              }}
            >
              <span>Repository &amp; Issues</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* 1. Overview & Independent Fan Project Status */}
          <section id="tos-overview" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              1. Overview &amp; Independent Fan Project Status
            </h3>
            <p className="opacity-90">
              <strong>Pony Network</strong> (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or &ldquo;us&rdquo;) is a fan-made
              community web application and companion toolset consisting of:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 opacity-90">
              <li>
                <strong>Web Application:</strong> A static web application built via GitHub Actions and hosted on
                GitHub Pages that uses Google Firebase (Authentication and Cloud Firestore) for accounts, pony
                profiles, client-resized image media, connections, badges, and preferences.
              </li>
              <li>
                <strong>Optional Local / Self-Hosted Express Sync Server:</strong> A Node/Express server script
                included in the project that runs only when manually started locally or in a separate Node environment.
                GitHub Pages serves static files only and does not run a live backend server.
              </li>
              <li>
                <strong>Optional Pony Friends Bookmarklet:</strong> A browser bookmarklet for optional use on active
                Pony Town pages.
              </li>
            </ul>
            <p className="opacity-90">
              Together, the web application, sync server endpoints (when running), and bookmarklet make up the
              &ldquo;Service.&rdquo; By accessing or using any part of the Service, you agree to these Terms of Service
              and our Official Community Privacy Policy (available at{' '}
              <a
                href="https://parrotfarmer.github.io/Pony/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:opacity-100"
              >
                https://parrotfarmer.github.io/Pony/
              </a>
              ). If you do not agree, do not use the Service.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 opacity-90">
              <li>
                <strong>Not affiliated with Pony Town:</strong> Pony Network and the Pony Friends bookmarklet are
                independent fan tools and are not affiliated with, endorsed by, sponsored by, or officially connected to
                Pony Town or its operators.
              </li>
              <li>
                <strong>Pony Town operates separately:</strong> We are not responsible for Pony Town&rsquo;s privacy
                practices, moderation, availability, game features, or data handling when you visit Pony Town pages or
                use game features.
              </li>
              <li>
                <strong>Sole maintainer &amp; self-hosting boundary:</strong> The hosted Pony Network web application is
                maintained by a single site administrator/maintainer. If you or another user run the Express sync server
                on your own machine or in a separate Node environment, we do not control, operate, or access data stored
                on that instance.
              </li>
            </ul>
          </section>

          {/* 2. Minimum Age (13+) */}
          <section id="tos-age" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              2. Minimum Age (13+)
            </h3>
            <p className="opacity-90">
              Pony Network is intended for users aged 13 and older (or the minimum age of digital consent in your
              jurisdiction, if higher). By creating an account or using the Service, you represent that you meet this
              age requirement.
            </p>
          </section>

          {/* 3. Accounts, Guest Use & Bookmarklet Sync Tokens */}
          <section id="tos-accounts" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              3. Accounts, Guest Use &amp; Bookmarklet Sync Tokens
            </h3>
            <ul className="list-disc pl-5 space-y-2 opacity-90">
              <li>
                <strong>Guest vs. signed-in access:</strong> You can browse public profiles or use the bookmarklet
                locally in an unauthenticated guest context (<code>pt_guest</code>) without an account. Signing in
                through Google Firebase Authentication (email/password or Google Sign-In) enables account-linked
                features.
              </li>
              <li>
                <strong>Account &amp; credential responsibility:</strong> Passwords are managed exclusively by Google
                Firebase and are never accessible to us. You are responsible for safeguarding your account access and
                for activity under your account.
              </li>
              <li>
                <strong>Bookmarklet execution &amp; sync tokens:</strong>
                <ul className="list-disc pl-5 mt-1.5 space-y-1.5">
                  <li>
                    Sync tokens (<code>pt_sync_token</code> / <code>syncToken</code>) are stateless HMAC-signed tokens
                    valid for 90 days unless the running server&rsquo;s auto-generated signing key is cleared or changed
                    earlier (or your account is banned or deleted).
                  </li>
                  <li>
                    Generating a new bookmarklet does not automatically revoke earlier tokens before their 90-day
                    expiration.
                  </li>
                  <li>
                    Because the bookmarklet runs in the host page&rsquo;s execution context rather than an isolated
                    extension sandbox, other scripts or browser extensions on that page share the same environment, and
                    browsers or extensions may cache or expose page-level data. Only trigger the bookmarklet on
                    trusted Pony Town pages.
                  </li>
                  <li>
                    Do not share bookmarklet scripts, screenshots containing active sync tokens, or local export files
                    (especially those containing others&rsquo; chat lines or personal details) publicly, and clear
                    browser storage on shared devices.
                  </li>
                </ul>
              </li>
            </ul>
          </section>

          {/* 4. Profiles, Uploaded Pictures, Written Text & Visibility */}
          <section id="tos-profiles" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              4. Profiles, Uploaded Pictures, Written Text &amp; Visibility
            </h3>
            <ul className="list-disc pl-5 space-y-2 opacity-90">
              <li>
                <strong>Profile &amp; media content:</strong> You may create and edit pony profiles and save written
                text and visual media—including pony name, avatar icon or uploaded/cropped image, species,
                element/affinity, location, cutie mark, personality, hobby, favorite treat, magical affinity, backstory,
                notes, connections, and virtual love/accrual or spend records.
              </li>
              <li>
                <strong>Ownership &amp; license to operate:</strong> You retain ownership of original profile text,
                character details, and uploaded images you submit to Pony Network (subject to third-party rights or
                fan-work boundaries). By saving text or uploading pictures, you grant us a non-exclusive, worldwide,
                royalty-free license to host, store, resize or process, display, cache, and transmit that content as
                needed to operate, secure, and maintain the Service—including displaying profiles, connection graphs,
                rankings/leaderboards, badges, and preferences.
              </li>
              <li>
                <strong>Rules for uploaded pictures &amp; written text:</strong>
                <ul className="list-disc pl-5 mt-1.5 space-y-1.5">
                  <li>
                    Only upload pictures and write text that you have the right to share, and respect third-party
                    copyrights, trademarks, and creator boundaries.
                  </li>
                  <li>
                    Do not upload or write content that is unlawful, harassing, abusive, threatening, defamatory,
                    doxxing, non-consensual, or otherwise prohibited by these Terms.
                  </li>
                  <li>
                    Keep sensitive personal information—such as real names, home addresses, private contact details,
                    passwords, sync tokens, or other people&rsquo;s private chat logs or personal details—out of profile
                    fields, notes, and <code>.json</code>/<code>.txt</code> exports.
                  </li>
                </ul>
              </li>
              <li>
                <strong>Public vs. restricted visibility &amp; caching:</strong>
                <ul className="list-disc pl-5 mt-1.5 space-y-1.5">
                  <li>
                    <em>Publicly visible:</em> Pony profiles, avatar icons or uploaded images, character attributes and
                    notes, pony connections, earned badges, and public status/store items are publicly readable on the
                    network.
                  </li>
                  <li>
                    <em>Restricted:</em> Badge lore and special badge page content are accessible only to badge owners
                    and the site administrator. Account email addresses, authentication metadata, sync tokens, connected
                    pony IDs, and personal theme settings are scoped per account on both the backend server and in
                    Firestore security rules so only the owning user and site administrators can access them.
                  </li>
                  <li>
                    <em>Caching &amp; local copies:</em> Removing a connection or editing/deleting profile text or
                    uploaded images updates cloud records, but cached views in other users&rsquo; browsers or local{' '}
                    <code>.json</code>/<code>.txt</code> export files may persist until refreshed or manually removed.
                  </li>
                </ul>
              </li>
            </ul>
          </section>

          {/* 5. Prohibited Conduct */}
          <section id="tos-conduct" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              5. Prohibited Conduct
            </h3>
            <p className="opacity-90">You agree not to use the Service to:</p>
            <ol className="list-decimal pl-5 space-y-1.5 opacity-90">
              <li>
                Violate applicable laws or infringe another person&rsquo;s intellectual property, privacy, or publicity
                rights.
              </li>
              <li>
                Harass, abuse, stalk, threaten, dox, impersonate others, or distribute harmful, hateful, or
                non-consensual content.
              </li>
              <li>
                Disrupt, attack, overload, scrape excessively, or attempt unauthorized access to accounts, restricted
                data, sync endpoints, or underlying infrastructure.
              </li>
              <li>
                Circumvent bans, role checks, or Firestore security rules, or submit forged or abusive sync, friend,
                or gift events.
              </li>
              <li>
                Use the bookmarklet or Service to cheat, exploit bugs, or violate rules on Pony Town or any third-party
                platform.
              </li>
            </ol>
          </section>

          {/* 6. Moderation, Bans, Account Deletion & Storage Limits */}
          <section id="tos-moderation" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              6. Moderation, Bans, Account Deletion &amp; Storage Limits
            </h3>
            <ul className="list-disc pl-5 space-y-2 opacity-90">
              <li>
                <strong>Admin moderation &amp; bans:</strong> As sole site administrator, the maintainer may enforce
                these Terms and protect the Service:
                <ul className="list-disc pl-5 mt-1.5 space-y-1.5">
                  <li>
                    <em>Ban / Unban:</em> Banning signs the user out and blocks logins and writes under Firestore
                    security rules without deleting stored records. Unbanning restores access without recovering
                    previously deleted data, and other users&rsquo; cached views may take a refresh to update.
                  </li>
                  <li>
                    <em>Profile &amp; content moderation:</em> The site administrator may edit, hide, or remove
                    individual pony profiles, uploaded images, or profile text that violate these Terms or pose
                    security, legal, or abuse risks, with or without deleting the underlying account.
                  </li>
                </ul>
              </li>
              <li>
                <strong>Account deletion:</strong> Signed-in users can delete their own account in Settings, which
                permanently deletes the Firebase Authentication account along with associated pony profiles, connections,
                settings, uploaded image data, and the Firestore profile/email document, purges active sync queues, and
                signs out active sessions (Firebase may require a recent sign-in first). Administrator account deletion
                permanently deletes all Firestore data for the account, clears active sync queues, and immediately signs
                out active sessions.
              </li>
              <li>
                <strong>Local storage &amp; no permanent backup guarantee:</strong> Deleting your cloud account does not
                automatically clear IndexedDB (<code>pt_logger_db</code> / <code>pt_store</code>) or{' '}
                <code>.json</code>/<code>.txt</code> export files on your device. Cloud data may change through edits,
                moderation, or service updates, and browser storage can be cleared or evicted by your browser under
                storage limits or privacy settings—so do not treat browser storage as permanent backup.
              </li>
            </ul>
          </section>

          {/* 7. Virtual Items & Badges */}
          <section id="tos-virtual" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              7. Virtual Items &amp; Badges
            </h3>
            <p className="opacity-90">
              Virtual love balances, accrual/spend records, daily free gifts, and badges are provided solely for
              community and roleplay features. They have no monetary value, cannot be redeemed for real money, cannot be
              transferred or traded outside intended Service mechanics, and may be adjusted, reset, or removed during
              maintenance, moderation, or service changes (and are removed from cloud records when you delete your
              account).
            </p>
          </section>

          {/* 8. Disclaimers & Limitation of Liability */}
          <section id="tos-disclaimers" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              8. Disclaimers &amp; Limitation of Liability
            </h3>
            <ul className="list-disc pl-5 space-y-2 opacity-90">
              <li>
                <strong>As-is service:</strong> Pony Network is provided on an &ldquo;AS IS&rdquo; and &ldquo;AS
                AVAILABLE&rdquo; basis without warranties of any kind, express or implied, including merchantability,
                fitness for a particular purpose, reliability, accuracy, or non-infringement. No internet service,
                browser script, sync server, or storage method is completely secure or error-free.
              </li>
              <li>
                <strong>Limitation of liability:</strong> To the fullest extent permitted by law, neither Pony Network
                nor its maintainer is liable for any indirect, incidental, special, consequential, or punitive damages,
                or for any loss of data, browser storage, export files, virtual items/badges, service interruptions, or
                activity on Pony Town or self-hosted servers.
              </li>
            </ul>
          </section>

          {/* 9. Changes to These Terms */}
          <section id="tos-changes" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              9. Changes to These Terms
            </h3>
            <p className="opacity-90">
              We may update these Terms as features, hosting, or legal requirements change. Updates take effect when
              posted with a revised Effective Date, and continuing to use the Service after an update takes effect means
              you accept the revised Terms.
            </p>
          </section>

          {/* 10. Contact */}
          <section id="tos-contact" className="space-y-3 pt-2 border-t" style={{ borderColor: effectiveBorderColor }}>
            <h3 className="text-base sm:text-lg font-bold">10. Contact</h3>
            <p className="opacity-90">
              For questions, content or moderation reports, or notices regarding these Terms, please open an issue on
              GitHub:
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://github.com/parrotfarmer/Pony/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-medium border text-sm transition-opacity hover:opacity-85 cursor-pointer shadow-sm"
                style={{
                  backgroundColor: theme.buttonColor,
                  color: theme.buttonTextColor,
                  borderColor: effectiveBorderColor,
                }}
              >
                <FileText className="w-4 h-4" />
                <span>https://github.com/parrotfarmer/Pony/issues</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
            <p className="text-xs opacity-80">
              Because GitHub issues are generally public, do not post email addresses, sync tokens, private chat logs,
              or sensitive personal information in issue threads.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-5 py-3 border-t shrink-0 text-xs"
          style={{ borderColor: effectiveBorderColor, backgroundColor: `${theme.bgColor}f5` }}
        >
          <span className="opacity-60 text-[11px]">Pony Network · Terms of Service</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl font-bold border transition-all cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: theme.buttonColor,
              color: theme.buttonTextColor,
              borderColor: effectiveBorderColor,
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
