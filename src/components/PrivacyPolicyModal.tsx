import React, { useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { X, Shield, ExternalLink, Calendar, Mail, FileText, CheckCircle2 } from 'lucide-react';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  const { theme } = useSettings();
  const [activeSection, setActiveSection] = useState<string | null>(null);

  if (!isOpen) return null;

  const effectiveBorderColor = theme.transparentAllBorders ? 'transparent' : theme.borderColor;

  const sections = [
    { id: 'sec-overview', label: '1. Overview' },
    { id: 'sec-collect', label: '2. Info Collected' },
    { id: 'sec-use', label: '3. Use of Info' },
    { id: 'sec-boundaries', label: '4. Public vs Private' },
    { id: 'sec-infra', label: '5. Infrastructure' },
    { id: 'sec-retention', label: '6. Retention & Security' },
    { id: 'sec-rights', label: '7. Your Controls' },
    { id: 'sec-age', label: '8. Age Limit (13+)' },
    { id: 'sec-contact', label: '11. Contact' },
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
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">Privacy Policy</h2>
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
            aria-label="Close Privacy Policy"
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

        {/* Scrollable Policy Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-8 text-sm leading-relaxed pr-3 sm:pr-6">
          {/* Top Banner / Contact Card */}
          <div
            className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            style={{
              borderColor: effectiveBorderColor,
              backgroundColor: `${theme.buttonColor}15`,
            }}
          >
            <div>
              <p className="font-semibold text-sm">Official Community Privacy Policy</p>
              <p className="opacity-80 mt-0.5">
                Effective Date: December 4, 2026 · Companion Toolset &amp; Independent Fan Project
              </p>
              <p className="opacity-80 mt-0.5">
                Web App &amp; Privacy Policy:{' '}
                <a
                  href="https://parrotfarmer.github.io/Pony/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:opacity-100"
                >
                  https://parrotfarmer.github.io/Pony/
                </a>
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
              <span>GitHub Issues</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* 1. Overview */}
          <section id="sec-overview" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              1. Overview
            </h3>
            <p>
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
                <strong>Optional Pony Friends Bookmarklet:</strong> A browser bookmarklet for optional use on Pony Town
                pages.
              </li>
            </ul>
            <p className="opacity-90">
              Together, the web application, sync server endpoints (when running), and bookmarklet make up the
              &ldquo;Service.&rdquo; Pony Network and the Pony Friends bookmarklet are independent fan tools and are
              not affiliated with, endorsed by, sponsored by, or officially connected to Pony Town or its operators. We
              are not responsible for Pony Town&rsquo;s privacy practices, moderation, or data handling when you visit
              Pony Town pages or use game features.
            </p>

            <div
              className="mt-3 p-4 rounded-xl border space-y-2 text-xs sm:text-sm"
              style={{ borderColor: effectiveBorderColor, backgroundColor: `${theme.bgColor}80` }}
            >
              <h4 className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Key Takeaways
              </h4>
              <ul className="space-y-2 opacity-95">
                <li>
                  <strong>No ad trackers or data sales:</strong> We do not use third-party advertising trackers, sell
                  personal data, or rent user information.
                </li>
                <li>
                  <strong>Sole maintainer & self-hosting boundary:</strong> The hosted Pony Network web application is
                  maintained by a single site administrator/maintainer. If you or another user run the Express sync
                  server on your own machine or separate host, we do not control, operate, or access data stored on
                  that instance.
                </li>
                <li>
                  <strong>Public vs. private boundaries:</strong> Pony profiles, avatar images, connections, and earned
                  badges are visible to other users. Account email addresses, authentication metadata, sync tokens,
                  connected pony IDs, personal theme settings, and badge lore are restricted (badge lore is restricted
                  to badge owners and the site administrator; sync tokens, connected pony IDs, and theme settings are
                  scoped per account on both the backend server and in Firestore security rules, accessible only to the
                  owning user and site administrators).
                </li>
                <li>
                  <strong>Your controls:</strong> You can browse public profiles or use the bookmarklet locally
                  (<code>pt_guest</code>, an unauthenticated guest context) without an account, clear browser storage or
                  local export files anytime, or delete your account in Settings to remove your cloud account and profile
                  records.
                </li>
              </ul>
            </div>
          </section>

          {/* 2. Information We Collect & How It Is Stored */}
          <section id="sec-collect" className="space-y-4">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              2. Information We Collect & How It Is Stored
            </h3>

            {/* Table */}
            <div
              className="border rounded-xl overflow-x-auto shadow-sm"
              style={{ borderColor: effectiveBorderColor }}
            >
              <table className="w-full text-xs text-left border-collapse min-w-[620px]">
                <thead>
                  <tr
                    className="border-b font-semibold"
                    style={{
                      borderColor: effectiveBorderColor,
                      backgroundColor: `${theme.buttonColor}20`,
                    }}
                  >
                    <th className="p-3 w-1/4">Data Category</th>
                    <th className="p-3 w-1/3">What Is Included</th>
                    <th className="p-3 w-1/4">Where It Is Stored</th>
                    <th className="p-3">Visibility</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10" style={{ borderColor: effectiveBorderColor }}>
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold align-top">Account & Sign-In</td>
                    <td className="p-3 align-top opacity-90">
                      Email address, authentication metadata (provider type and user ID; passwords are never
                      accessible to us), display name, profile photo, role (role / isAdmin), ban status, and account
                      timestamps
                    </td>
                    <td className="p-3 align-top opacity-90">Firebase Authentication & Cloud Firestore</td>
                    <td className="p-3 align-top opacity-90 font-medium">
                      Restricted to your account and the site administrator
                    </td>
                  </tr>
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold align-top">Pony Profiles & Media</td>
                    <td className="p-3 align-top opacity-90">
                      Pony name, avatar icon or client-resized uploaded/cropped image, species, element/affinity,
                      location, cutie mark, personality, hobby, favorite treat, magical affinity, backstory, notes, and
                      virtual love/accrual records
                    </td>
                    <td className="p-3 align-top opacity-90">Cloud Firestore</td>
                    <td className="p-3 align-top opacity-90 font-medium">Publicly readable on the network</td>
                  </tr>
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold align-top">Connections, Badges & Store</td>
                    <td className="p-3 align-top opacity-90">
                      Pony relationship links, status tiers, unlocked/accepted badges, daily free gift records, and
                      virtual balance/spend records
                    </td>
                    <td className="p-3 align-top opacity-90">
                      Cloud Firestore & localStorage (cached/local UI state)
                    </td>
                    <td className="p-3 align-top opacity-90 font-medium">
                      Public (except badge lore/page content, which is restricted to badge owners and the site
                      administrator; connected pony IDs are scoped per account to the owning user and site
                      administrators)
                    </td>
                  </tr>
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold align-top">Browser Storage & Bookmarklet Snapshot</td>
                    <td className="p-3 align-top opacity-90">
                      UI preferences, cached network data, processed event IDs, pt_sync_token, and bookmarklet CFG
                      snapshot (Firebase public client config, sourcePonyId, registered/connected pony lists, gift
                      dates, and theme settings)
                    </td>
                    <td className="p-3 align-top opacity-90">Browser localStorage & bookmarklet URL script</td>
                    <td className="p-3 align-top opacity-90 font-medium">
                      Local to your browser/bookmarklet until cleared, evicted, or shared; connected pony IDs and theme
                      settings are scoped per account to the owning user and site administrators
                    </td>
                  </tr>
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold align-top">Bookmarklet Local Data & Exports</td>
                    <td className="p-3 align-top opacity-90">
                      Captured chat entries, saved friends, highlight colors/flags, cached pony lists,
                      gift/notification markers, folder handles, and optional .json/.txt exports
                    </td>
                    <td className="p-3 align-top opacity-90">
                      Browser IndexedDB (pt_logger_db / pt_store) & user-selected folder/downloads
                    </td>
                    <td className="p-3 align-top opacity-90 font-medium">Local to your device/browser</td>
                  </tr>
                  <tr className="hover:bg-white/5 transition-colors">
                    <td className="p-3 font-semibold align-top">Sync Server Queue &amp; State</td>
                    <td className="p-3 align-top opacity-90">
                      Stateless 90-day HMAC sync tokens (&#123; uid, ponyId, exp &#125;), queued friend/gift events,
                      gift cooldowns, connected pony IDs, and theme snapshots
                    </td>
                    <td className="p-3 align-top opacity-90">
                      Local/self-hosted Express server memory &amp; temporary disk file
                      (pony-network-bookmarklet-sync.json)
                    </td>
                    <td className="p-3 align-top opacity-90 font-medium">
                      Scoped to your account/pony on the running server (sync tokens, connected pony IDs, and theme
                      settings are accessible only to the owning user and site administrators); public directory and UTC
                      date are exposed via API when running
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Subsection A */}
            <div className="space-y-2 pt-2">
              <h4 className="font-bold text-sm">A. Account & Sign-In Data</h4>
              <p className="opacity-90">
                When you sign in through Google Firebase Authentication (email/password or Google Sign-In), we process
                your email address, authentication metadata (passwords are managed exclusively by Google Firebase and
                are never accessible to us), display name, profile picture (if provided), user ID, role, ban status, and
                account timestamps. Signed-out visitors can view public content and use local browser preferences
                without an account.
              </p>
            </div>

            {/* Subsection B */}
            <div className="space-y-2 pt-2">
              <h4 className="font-bold text-sm">B. Pony Profiles, Uploaded Media &amp; Badge Lore</h4>
              <p className="opacity-90">
                When you create or edit a pony profile or use network features, Cloud Firestore stores your character
                details, client-side resized/cropped avatar and background images, connections, virtual love
                accrual/spend totals, daily gift records, and badge unlocks. Badge lore and special badge page content
                are stored separately from public status items and are restricted to users whose ponies own that badge
                and to the site administrator.
              </p>
            </div>

            {/* Subsection C */}
            <div className="space-y-2 pt-2">
              <h4 className="font-bold text-sm">C. Browser Storage (localStorage) & Bookmarklet Configuration</h4>
              <p className="opacity-90">
                Pony Network uses <code>localStorage</code> in your browser to save UI preferences, cached records,
                processed event IDs, and your sync token (<code>pt_sync_token</code>).
              </p>
              <p className="opacity-90">
                When you generate the Pony Friends bookmarklet while signed in, the app requests a sync token and
                embeds a configuration object (<code>CFG</code>) directly into the bookmarklet script containing{' '}
                <code>appOrigin</code>, public Firebase client identifiers (<code>apiKey</code>, <code>projectId</code>,
                and <code>databaseId</code>), your <code>syncToken</code>, <code>sourcePonyId</code>, registered seed
                ponies, connected pony IDs, daily free gift dates, and theme colors/opacity settings:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 opacity-90 text-xs sm:text-sm">
                <li>
                  <strong>Public client config vs. sync credential:</strong> The Firebase apiKey inside CFG is a
                  standard public client identifier used to route requests to Google APIs, not a secret or
                  administrative key. Your syncToken is the credential used to authenticate bookmarklet sync actions for
                  your account and pony, and is scoped per account to you and site administrators.
                </li>
                <li>
                  <strong>Stateless 90-day token lifecycle:</strong> Sync tokens are stateless HMAC-signed tokens valid
                  for 90 days, signed using an automatically generated server-side key (or an optional configured key if
                  self-hosted). You can generate multiple tokens across devices or ponies. Because tokens are stateless,
                  generating a new bookmarklet does not automatically revoke earlier tokens; prior tokens remain valid
                  until their 90-day expiration, until your account is banned or deleted, or until the running
                  server&rsquo;s signing key is cleared or changed.
                </li>
                <li>
                  <strong>Handling precautions:</strong> Anyone who views, copies, or shares your bookmarklet string—or
                  uses a browser session holding an active sync token—may see embedded snapshot values or submit sync
                  events using an active token. Avoid sharing bookmarklets or screenshots containing active sync tokens,
                  and clear browser storage on shared devices.
                </li>
              </ul>
            </div>

            {/* Subsection D */}
            <div className="space-y-2 pt-2">
              <h4 className="font-bold text-sm">D. Optional Pony Friends Bookmarklet</h4>
              <p className="opacity-90">
                The Pony Friends bookmarklet is opt-in and runs only when you trigger it on an active Pony Town
                tab—never in the background or on unrelated websites. Once triggered in a tab, it stays active in that
                tab session until closed or reloaded:
              </p>
              <ul className="list-disc pl-5 space-y-1.5 opacity-90 text-xs sm:text-sm">
                <li>
                  <strong>In-page scanning & alerts:</strong> Uses a <code>MutationObserver</code> on{' '}
                  <code>document.body</code>, click listeners on chat author names (including Ctrl/Cmd-click profile
                  opening for registered ponies), and in-tab timers to scan visible chat lines, highlight saved friends,
                  display notifications, and play local sounds via Web Audio or temporary in-memory WAV Blob URLs.
                  Because a bookmarklet runs in the host page&rsquo;s execution context rather than an isolated extension
                  sandbox, other scripts or extensions on that page share the same environment; browsers and extensions
                  can also cache or expose page-level data outside our control, so only trigger the bookmarklet on
                  trusted pages.
                </li>
                <li>
                  <strong>IndexedDB (pt_logger_db / pt_store):</strong> Stores captured chat entries (
                  <code>friends</code>), saved friends (<code>addedFriends</code>), highlight colors (
                  <code>highlightedFriends</code>), highlight-disabled flags (<code>highlightDisabledFriends</code>),
                  registered and connected pony caches (<code>registeredPonies</code>, <code>connectedPonies</code>),
                  removed pony markers (<code>removedPonies</code>), daily free gift records (
                  <code>dailyFreeGifts</code>), notification settings (<code>notifSettings</code>), daily notification
                  markers (<code>notifiedToday</code>), and directory handles (<code>dirHandle</code>,{' '}
                  <code>dirParentHandle</code>, <code>logFolderName</code>) under the active site origin.
                </li>
                <li>
                  <strong>Local folder exports & merging:</strong> When supported and granted by you through your
                  browser&rsquo;s folder picker (defaulting to <em>PT Log</em>), the bookmarklet can write .json or .txt
                  files (<code>saved-friends.json</code>, <code>saved-friends.txt</code>,{' '}
                  <code>captured-friends.json</code>, <code>captured-friends.txt</code>) or fall back to standard
                  browser downloads. Linking a folder can also read <code>saved-friends.json</code> to merge saved
                  friends and highlight colors into your local session. Exported files are plain text or JSON and may
                  include pony names, friend entries, highlight colors, channel/source details, and timestamps; avoid
                  exporting into shared cloud-sync folders or sharing files containing others&rsquo; chat or personal
                  details.
                </li>
                <li>
                  <strong>Bookmarklet sync endpoints:</strong> When connected to a running Express sync server
                  and triggered by you, the bookmarklet and web app communicate with sync endpoints:
                  <ul className="list-circle pl-5 mt-1 space-y-1">
                    <li>
                      <em>Directory &amp; scoped sync:</em> The registered ponies directory endpoint returns public pony
                      names, species/elements, owner names, IDs, and current UTC date, and enriches the response with
                      connected pony IDs, theme settings, and daily free gift records when a valid token is provided.
                    </li>
                    <li>
                      <em>Friend &amp; gift actions:</em> Friend-add, friend-remove, and daily free gift endpoints queue
                      events for synchronization. Friend-remove and POST free-gift requests require a valid syncToken,
                      while friend-add POST/GET and GET free-gift requests fall back to a <code>pt_guest</code> context so
                      users without an account can still use the bookmarklet.
                    </li>
                    <li>
                      <em>Web-app synchronization:</em> Signed-in web sessions sync directory snapshots, themes, and
                      queued bookmarklet events with Firestore. Sync tokens, connected pony IDs, and theme settings are
                      strictly scoped per account on both the backend server and in Firestore security rules, accessible
                      only to the owning user and site administrators.
                    </li>
                    <li>
                      <em>Token transmission &amp; technical logs:</em> Sync tokens are transmitted using HTTP headers (
                      <code>X-Sync-Token</code>) and request bodies rather than URL query parameters (with{' '}
                      <code>Referrer-Policy: no-referrer</code> on API responses), helping prevent credentials from
                      appearing in browser history, Referer headers, or server access logs while preserving image
                      beacon fallbacks. Other non-token parameters (such as username, targetPonyId, color, and
                      timestamp), along with IP addresses, timestamps, and user-agent headers, may still appear in
                      browser history, local server logs, or hosting/proxy logs.
                    </li>
                  </ul>
                </li>
              </ul>
              <p className="opacity-90 pt-1 text-xs sm:text-sm">
                IndexedDB storage and local folder exports work completely offline without cloud sync or a running sync
                server. Activity inside Pony Town is governed independently by Pony Town&rsquo;s own terms and privacy
                policy.
              </p>
            </div>
          </section>

          {/* 3. How We Use Information */}
          <section id="sec-use" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              3. How We Use Information
            </h3>
            <p>We use collected information to:</p>
            <ul className="list-disc pl-5 space-y-1.5 opacity-90">
              <li>
                Authenticate accounts, enforce role and ban restrictions, and protect owner-restricted records through
                Firebase Authentication, Firestore security rules, and server checks.
              </li>
              <li>
                Display pony profiles, uploaded images, connection graphs, leaderboards/rankings, badge unlocks, and
                virtual love balances.
              </li>
              <li>Apply themes, borders, and display preferences across the web app and bookmarklet.</li>
              <li>
                Synchronize optional friend connections, daily free gifts, and pony directory caches between Pony Town
                and Pony Network when paired and triggered.
              </li>
              <li>Maintain security, prevent abuse, and keep the Service reliable.</li>
            </ul>
            <p className="opacity-90">
              Because we do not sell personal data or track users across third-party websites for advertising, our
              behavior does not change in response to browser Do Not Track (DNT) signals.
            </p>
          </section>

          {/* 4. Public vs. Private Information */}
          <section id="sec-boundaries" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              4. Public vs. Private Information
            </h3>
            <div className="space-y-2 opacity-90">
              <p>
                <strong>Publicly visible:</strong> Pony profiles, avatar icons or uploaded images, character attributes
                and notes, pony connections, earned badges, and public status/store items are publicly readable. Only
                share images, text, notes, or connections you have the right to share. Keep sensitive personal details,
                private links, credentials, and others&rsquo; confidential data out of profiles, notes, and exported
                files. Removing a connection deletes your connection record, though cached views in other users&rsquo;
                browsers may persist until refreshed.
              </p>
              <p>
                <strong>Private & restricted:</strong> Account email addresses, authentication metadata, sync tokens,
                connected pony IDs, and personal theme or unlock settings are restricted and scoped per account on both
                the backend server and in Firestore security rules so they are accessible only to the owning user and
                site administrators (account passwords are never visible to us). The site administrator accesses
                restricted data only for moderation, abuse/security enforcement, maintenance, or troubleshooting (and
                does not access data stored on separate, self-hosted instances run by other users). Badge lore and
                special badge page content are accessible only to owners of that badge and the site administrator.
              </p>
            </div>
          </section>

          {/* 5. Third-Party Infrastructure & Services */}
          <section id="sec-infra" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              5. Third-Party Infrastructure & Services
            </h3>
            <ul className="list-disc pl-5 space-y-2 opacity-90">
              <li>
                <strong>GitHub (GitHub Pages & GitHub Actions):</strong> Builds (<code>./dist</code>) and serves the
                static web application, which may generate standard technical connection and workflow logs (such as IP
                addresses and browser metadata) under GitHub&rsquo;s privacy policy. GitHub Pages does not run a live
                backend server.
              </li>
              <li>
                <strong>Google Firebase (Authentication &amp; Cloud Firestore):</strong> Provides authentication and cloud
                database storage (including client-resized image media stored in Firestore documents) under Google&rsquo;s
                privacy policy.
              </li>
              <li>
                <strong>Local / Self-Hosted Sync Server Environment:</strong> If you or another user manually run the
                Express sync server locally or in a separate Node environment, that runtime environment processes
                bookmarklet sync requests and temporary queue storage on that machine. We do not operate or access
                self-hosted instances run by other users.
              </li>
              <li>
                <strong>Pony Town:</strong> Governs your use of Pony Town itself independently under its own terms and
                privacy policy, and Pony Network is not responsible for Pony Town&rsquo;s data practices or moderation.
              </li>
            </ul>
          </section>

          {/* 6. Data Retention, Moderation & Security */}
          <section id="sec-retention" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              6. Data Retention, Moderation & Security
            </h3>
            <div className="space-y-2.5 opacity-90">
              <p>
                <strong>Retention:</strong> Cloud records remain in Cloud Firestore until modified, removed, or deleted
                with your account. Local browser storage (<code>localStorage</code> and IndexedDB) and standalone export
                files remain on your device until cleared, deleted, evicted by your browser under storage limits or
                privacy settings, or removed by you—so browser storage should not be treated as permanent backup.
                Stateless sync tokens expire after 90 days unless the running server&rsquo;s auto-generated signing key
                file (stored in temporary disk storage when no custom key is configured) is cleared or changed earlier,
                and tokens associated with banned or deleted accounts are rejected on the sync server. When the Express sync
                server runs, queued events, daily gift cooldowns, connected pony caches, and theme snapshots are kept in
                memory and persisted to a temporary local file (
                <code>pony-network-bookmarklet-sync.json</code>) until acknowledged, pruned, or purged.
              </p>
              <div>
                <strong>Moderation &amp; admin actions:</strong> As sole site administrator, the maintainer may Ban, Unban,
                or Delete accounts in the User Accounts Registry:
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  <li>
                    <em>Ban / Unban:</em> Banning signs the user out and blocks logins, writes under Firestore security
                    rules, and sync server requests without deleting stored records. Unbanning restores access without
                    recovering previously deleted data (and other users&rsquo; cached views may take a refresh to
                    update).
                  </li>
                  <li>
                    <em>Administrator account deletion:</em> Permanently deletes all Firestore data for the account—all
                    associated pony profiles, connections, settings, uploaded image data, and the user&rsquo;s Firestore
                    profile/email document—purges active sync queues/caches, and immediately signs out active
                    sessions.
                  </li>
                  <li>
                    <em>Profile &amp; content moderation:</em> The site administrator may also edit, hide, or remove
                    individual pony profiles, uploaded images, or profile text with or without deleting the underlying
                    account.
                  </li>
                </ul>
              </div>
              <p>
                <strong>Security & queue enforcement:</strong> Sync tokens are transmitted via <code>X-Sync-Token</code>{' '}
                headers and request bodies rather than URL query parameters while preserving image beacon fallbacks,
                reducing exposure in browser history, Referer headers, and server access logs. Incoming bookmarklet
                events are checked by token signature and expiration before being queued. On both the backend server and
                in Firestore security rules, sync tokens, connected pony IDs, and theme settings are strictly scoped per
                account to the owning user and site administrators, and Firestore security rules enforce{' '}
                <code>isNotBanned()</code> and ownership checks on writes across collections, rejecting unauthorized
                changes. While we combine security rules, token signatures, and server checks, no internet service,
                backend server, or storage method is completely secure.
              </p>
            </div>
          </section>

          {/* 7. Your Controls, Privacy Rights & Account Deletion */}
          <section id="sec-rights" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              7. Your Controls, Privacy Rights & Account Deletion
            </h3>
            <ul className="list-disc pl-5 space-y-2 opacity-90">
              <li>
                <strong>Clear local & bookmarklet data:</strong> You can clear <code>localStorage</code> and IndexedDB
                in your browser, remove the Pony Friends bookmarklet, or delete exported .json/.txt files from your
                device anytime (browsers may also evict stored data automatically). Generating a new bookmarklet does
                not automatically revoke older 90-day HMAC tokens before expiration unless the running server&rsquo;s
                signing key is cleared or changed.
              </li>
              <li>
                <strong>Delete your account:</strong> Signed-in users can delete their own account from Settings. Self
                account deletion permanently deletes your Firebase Authentication account along with your associated pony
                profiles, connections, settings, uploaded image data, and Firestore profile/email document, purges
                active sync queues/caches, and signs out active sessions. For security, Firebase may require a recent
                sign-in before completing account deletion—if deletion fails, sign out, sign back in, and retry in
                Settings, or contact us for assistance. Deleting your cloud account does not automatically wipe
                IndexedDB or exported files on your device.
              </li>
              <li>
                <strong>Access, correction & deletion requests:</strong> Regardless of where you live, you may request
                access to, correction of, or deletion of personal data associated with your account by reaching out
                through our contact channel below. We will review and respond to requests as reasonably and promptly as
                practical for a single-maintainer fan project.
              </li>
            </ul>
          </section>

          {/* 8. Minimum Age (13+) */}
          <section id="sec-age" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              8. Minimum Age (13+)
            </h3>
            <p className="opacity-90">
              Pony Network is intended for users aged 13 and older, and we do not knowingly collect personal
              information from children under 13. If you learn that a child under 13 has created an account or provided
              personal information, please contact us right away so we can promptly disable or delete the account and
              remove associated personal data.
            </p>
          </section>

          {/* 9. International Processing */}
          <section id="sec-international" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              9. International Processing
            </h3>
            <p className="opacity-90">
              Because GitHub and Google Firebase use global infrastructure, information may be processed or stored in
              the United States or other regions where those services operate.
            </p>
          </section>

          {/* 10. Changes to This Policy */}
          <section id="sec-changes" className="space-y-3">
            <h3 className="text-base sm:text-lg font-bold border-b pb-1.5" style={{ borderColor: effectiveBorderColor }}>
              10. Changes to This Policy
            </h3>
            <p className="opacity-90">
              We may update this Privacy Policy as features, hosting, or legal requirements change. Updates take effect
              when posted with a revised Effective Date, and continuing to use the Service after an update takes effect
              means you acknowledge the revised policy.
            </p>
          </section>

          {/* 11. Contact */}
          <section id="sec-contact" className="space-y-3 pt-2 border-t" style={{ borderColor: effectiveBorderColor }}>
            <h3 className="text-base sm:text-lg font-bold">11. Contact</h3>
            <p className="opacity-90">
              If you have any questions, feedback, or privacy-related requests, please open an issue on GitHub:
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
          <span className="opacity-60 text-[11px]">Pony Network · Privacy Policy</span>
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
